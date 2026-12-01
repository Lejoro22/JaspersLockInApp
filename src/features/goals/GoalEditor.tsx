// Dialog "Neues Ziel" / "Ziel bearbeiten" – global in App.tsx, gesteuert über useUI.goalEditor.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Dialog, Floating, GoalIconView, SavedIndicator, Segmented, Toggle } from '../../components/ui';
import { RichText, richTextExpanded } from '../../components/RichText';
import { DEFAULT_GOAL_COLOR, GOAL_COLORS, useStore } from '../../store/store';
import { useFolders, useGoal } from '../../store/selectors';
import { useUI } from '../../store/ui';
import type { Goal, GoalIcon, ID, SymbolName } from '../../lib/types';
import { useGoalsUI } from './goalsUI';
import { CelebrationBanner } from './CelebrationBanner';
import { HoursInput } from './HoursInput';
import './goals.css';
import './goalEditor.css';

const SYMBOLS: { value: SymbolName; label: string }[] = [
  { value: 'rocket', label: 'Rakete' },
  { value: 'run', label: 'Laufen' },
  { value: 'book', label: 'Buch' },
  { value: 'video', label: 'Video' },
  { value: 'target', label: 'Zielscheibe' },
  { value: 'flame', label: 'Flamme' },
  { value: 'trophy', label: 'Pokal' },
  { value: 'sparkle', label: 'Funkeln' },
];

const EMOJI_CATEGORIES: Record<string, string[]> = {
  Beliebt: ['🚀', '🎯', '🔥', '⭐', '💡', '🏆', '✨', '💪', '📈', '❤️', '🌱', '⚡', '🎉', '🧠', '👑', '💎'],
  Arbeit: ['💼', '💻', '📊', '📝', '📅', '📌', '🗂️', '📎', '🖥️', '📞', '✉️', '🧾', '🛠️', '⚙️', '🧮', '🏢'],
  Kreativ: ['🎨', '🎬', '🎵', '🎸', '📷', '✍️', '🎤', '🎹', '🖌️', '📚', '🎭', '🧵', '🪄', '🎮', '📽️', '🖋️'],
  Wohlbefinden: ['🧘', '🏃', '🚴', '🏊', '🥗', '💧', '😴', '🍎', '🌿', '☀️', '🫶', '🧗', '🏋️', '🚶', '🥾', '🍵'],
  Leben: ['🏠', '👨‍👩‍👧', '✈️', '🌍', '💰', '🐶', '🌸', '🍳', '🎓', '🛒', '🚗', '🎁', '🪴', '🗺️', '⛺', '🤝'],
};

interface Draft {
  title: string;
  description: string;
  color: string;
  icon: GoalIcon;
  folderId: ID | null;
  showTarget: boolean;
  weeklyTargetHours: number | null;
}
const emptyDraft = (folderId: ID | null): Draft => ({
  title: '',
  description: '',
  color: DEFAULT_GOAL_COLOR,
  icon: { kind: 'symbol', value: 'target' },
  folderId,
  showTarget: false,
  weeklyTargetHours: null,
});
/** Vorschlag, wenn man das Stundenziel zum ersten Mal einschaltet */
const DEFAULT_TARGET_H = 5;

export function GoalEditor() {
  const mode = useUI((s) => s.goalEditor);
  const open = useUI((s) => s.openGoalEditor);
  const goal = useGoal(mode && mode !== 'new' ? mode : null);
  const onGoalsPage = useLocation().pathname === '/ziele';

  // Bearbeiten eines (inzwischen) gelöschten Ziels → Dialog schließen
  useEffect(() => {
    if (mode && mode !== 'new' && !goal) open(null);
  }, [mode, goal, open]);

  const isOpen = mode === 'new' || !!goal;
  return (
    <>
      {isOpen && <GoalEditorDialog key={mode ?? ''} goal={mode === 'new' ? null : goal} onClose={() => open(null)} />}
      {/* außerhalb der Ziele-Seite schwebt das Feier-Banner über der aktuellen Seite */}
      {!onGoalsPage && <CelebrationBanner overlay />}
    </>
  );
}

function GoalEditorDialog({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  const isNew = !goal;
  const { addGoal, updateGoal, deleteGoal, completeGoal, reopenGoal } = useStore.getState();
  const celebrate = useGoalsUI((s) => s.celebrate);
  const setTab = useGoalsUI((s) => s.setTab);
  const showToast = useUI((s) => s.showToast);

  // Neu-Modus: lokaler Entwurf; Bearbeiten-Modus: jede Änderung sofort speichern (Autosave)
  const [draft, setDraft] = useState<Draft>(() =>
    goal
      ? {
          title: goal.title,
          description: goal.description,
          color: goal.color,
          icon: goal.icon,
          folderId: goal.folderId ?? null,
          showTarget: !!goal.showTarget,
          weeklyTargetHours: goal.weeklyTargetHours ?? null,
        }
      : // "Neues Ziel" aus einem Ordner heraus → Ordner vorbelegen
        emptyDraft(useGoalsUI.getState().pendingFolderId),
  );
  // Vorbelegung nur einmal verwenden
  useEffect(() => useGoalsUI.getState().setPendingFolder(null), []);
  const [saved, setSaved] = useState(false);
  const change = (patch: Partial<Draft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (goal) {
      // leeren Namen nicht speichern – beim Verlassen des Feldes wird der alte wiederhergestellt
      const p = { ...patch };
      if (p.title !== undefined && !p.title.trim()) delete p.title;
      if (Object.keys(p).length) {
        updateGoal(goal.id, p);
        setSaved(true);
      }
    }
  };
  // Beschreibung: stabile Callback-Referenz, damit der (memoisierte) Editor nicht neu rendert
  const goalId = goal?.id;
  const onDescription = useCallback(
    (html: string) => {
      setDraft((d) => ({ ...d, description: html }));
      if (goalId) {
        useStore.getState().updateGoal(goalId, { description: html });
        setSaved(true);
      }
    },
    [goalId],
  );

  const [iconAnchor, setIconAnchor] = useState<HTMLElement | null>(null);
  // Floating ignoriert Klicks innerhalb von Dialogen – hier selbst "außerhalb klicken = schließen"
  useEffect(() => {
    if (!iconAnchor) return;
    const h = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest('.ged-pop') && !iconAnchor.contains(t)) setIconAnchor(null);
    };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [iconAnchor]);
  const nameRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (isNew) nameRef.current?.focus();
  }, [isNew]);

  const create = () => {
    if (!draft.title.trim()) return;
    addGoal({ ...draft, title: draft.title.trim() });
    setTab('active');
    onClose();
    showToast('Ziel erstellt');
  };

  // Esc/Hintergrund-Klick: nicht schließen, solange ein Popover oder der große Editor offen ist
  const safeClose = () => {
    // …oder gerade ein neuer Ordner benannt wird (Esc schließt dann nur diese Eingabe)
    if (document.querySelector('.floating') || document.querySelector('.ged-folder-new') || richTextExpanded()) return;
    onClose();
  };

  const complete = () => {
    if (!goal) return;
    completeGoal(goal.id);
    celebrate(goal.id);
    onClose();
    showToast('Ziel abgeschlossen', { undo: true });
  };
  const reopen = () => {
    if (!goal) return;
    reopenGoal(goal.id);
    setTab('active');
    showToast('Ziel wieder geöffnet');
  };
  const remove = () => {
    if (!goal) return;
    deleteGoal(goal.id);
    onClose();
    showToast('Ziel gelöscht', { undo: true });
  };

  return (
    <Dialog open onClose={safeClose} width={860} className="ged" labelledBy="ged-title">
      <h2 id="ged-title" className="sr-only">
        {isNew ? 'Neues Ziel' : 'Ziel bearbeiten'}
      </h2>
      <button type="button" className="icon-btn ged-close" aria-label="Schließen" onClick={onClose}>
        <Icon name="close" size={15} />
      </button>
      <div className="ged-grid">
        <div className="ged-main">
          <div className="ged-kicker">{isNew ? 'Neues Ziel' : goal?.completedAt ? 'Abgeschlossenes Ziel' : 'Ziel bearbeiten'}</div>
          <button
            type="button"
            className="ged-icon-btn"
            style={{ ['--goal' as string]: draft.color }}
            onClick={(e) => setIconAnchor(iconAnchor ? null : e.currentTarget)}
            aria-label="Ziel-Symbol auswählen"
            title="Ziel-Symbol auswählen"
          >
            <GoalIconView icon={draft.icon} color={draft.color} size={24} />
          </button>
          <input
            ref={nameRef}
            className="ged-name"
            placeholder="z. B. das MVP veröffentlichen"
            value={draft.title}
            onChange={(e) => change({ title: e.target.value })}
            onBlur={() => goal && !draft.title.trim() && setDraft((d) => ({ ...d, title: goal.title }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && isNew) create();
            }}
            aria-label="Name des Ziels"
          />
          <div className="ged-desc">
            <RichText value={draft.description} onChange={onDescription} placeholder="Beschreibe, warum dieses Ziel wichtig ist …" />
          </div>
        </div>

        <aside className="ged-side">
          <div className="field-label">Farbe</div>
          <ColorPicker value={draft.color} onChange={(color) => change({ color })} />
          <div className="field-label ged-side-label">Symbol</div>
          <button type="button" className="ged-symbol-row" onClick={(e) => setIconAnchor(iconAnchor ? null : e.currentTarget)}>
            <span className="ged-symbol-mini">
              <GoalIconView icon={draft.icon} color={draft.color} size={16} />
            </span>
            {draft.icon.kind === 'symbol' ? SYMBOLS.find((s) => s.value === draft.icon.value)?.label : 'Emoji'}
            <Icon name="chevronDown" size={13} className="ged-symbol-chev" />
          </button>

          <div className="field-label ged-side-label">Ordner</div>
          <FolderSelect value={draft.folderId} onChange={(folderId) => change({ folderId })} />

          <div className="field-label ged-side-label">Stundenziel</div>
          <label className="ged-target-row">
            <span>Wochenziel anzeigen</span>
            <Toggle
              checked={draft.showTarget}
              label="Wochenziel anzeigen"
              onChange={(v) => change({ showTarget: v, weeklyTargetHours: draft.weeklyTargetHours ?? (v ? DEFAULT_TARGET_H : null) })}
            />
          </label>
          <div className={`ged-target-hours${draft.showTarget ? '' : ' is-off'}`}>
            <HoursInput
              value={draft.weeklyTargetHours ?? DEFAULT_TARGET_H}
              disabled={!draft.showTarget}
              onChange={(weeklyTargetHours) => change({ weeklyTargetHours })}
            />
            <span className="ged-target-unit">h pro Woche</span>
          </div>
          <p className="ged-target-hint">Für Dinge wie Gym einfach aus lassen – dann zählt nur die Zeit.</p>
        </aside>
      </div>

      <div className="ged-foot">
        {isNew ? (
          <>
            <span className="ged-foot-hint">
              Mit <kbd className="kbd">Enter</kbd> erstellen
            </span>
            <button type="button" className="btn" onClick={onClose}>
              Abbrechen
            </button>
            <button type="button" className="btn btn-primary" disabled={!draft.title.trim()} onClick={create}>
              Ziel erstellen
            </button>
          </>
        ) : (
          <>
            <span className={`ged-saved${saved ? ' show' : ''}`}>
              <SavedIndicator />
            </span>
            <button type="button" className="btn btn-danger" onClick={remove}>
              <Icon name="trash" size={14} /> Löschen
            </button>
            {goal?.completedAt ? (
              <button type="button" className="btn" onClick={reopen}>
                <Icon name="undo" size={14} /> Ziel wieder öffnen
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={complete}>
                <Icon name="check" size={14} strokeWidth={2} /> Ziel abschließen
              </button>
            )}
          </>
        )}
      </div>

      <Floating anchor={iconAnchor} open={!!iconAnchor} onClose={() => setIconAnchor(null)} width={348} className="ged-pop">
        <IconPicker
          value={draft.icon}
          color={draft.color}
          onChange={(icon) => {
            change({ icon });
            setIconAnchor(null);
          }}
        />
      </Floating>
    </Dialog>
  );
}

/** 10 Farbkreise + eigene Farbe (nativer Farbwähler) */
function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  const custom = !GOAL_COLORS.includes(value.toLowerCase());
  return (
    <div className="ged-colors" role="radiogroup" aria-label="Farbe">
      {GOAL_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c}
          aria-label={c}
          className={`ged-color${value.toLowerCase() === c ? ' active' : ''}`}
          style={{ background: c }}
          onClick={() => onChange(c)}
        />
      ))}
      {/* label um das versteckte input: Klick öffnet den System-Farbwähler */}
      <label
        className={`ged-color ged-color-custom${custom ? ' active' : ''}`}
        style={custom ? { background: value } : undefined}
        title="Eigene Farbe"
      >
        {!custom && <Icon name="plus" size={13} />}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Eigene Farbe" />
      </label>
    </div>
  );
}

/** Popover "Ziel-Symbol auswählen" mit Tabs Symbole / Emoji */
function IconPicker({ value, color, onChange }: { value: GoalIcon; color: string; onChange: (i: GoalIcon) => void }) {
  const [tab, setTab] = useState<'symbol' | 'emoji'>(value.kind);
  const [cat, setCat] = useState<string>('Beliebt');
  const [text, setText] = useState(value.kind === 'emoji' ? value.value : '');
  const applyText = () => {
    // nur das erste "Zeichen" (Graphem) übernehmen – Emojis können aus mehreren Codepoints bestehen
    const seg = [...new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(text.trim())][0]?.segment;
    if (seg) onChange({ kind: 'emoji', value: seg });
  };
  return (
    <div className="ged-picker">
      <div className="ged-picker-head">
        <div className="ged-picker-title">Ziel-Symbol auswählen</div>
        <div className="ged-picker-sub">Gib deinem Ziel ein Gesicht.</div>
      </div>
      <Segmented
        size="sm"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'symbol', label: 'Symbole' },
          { value: 'emoji', label: 'Emoji' },
        ]}
      />
      {tab === 'symbol' ? (
        <div className="ged-symbols">
          {SYMBOLS.map((s) => {
            const active = value.kind === 'symbol' && value.value === s.value;
            return (
              <button
                key={s.value}
                type="button"
                className={`ged-symbol${active ? ' active' : ''}`}
                title={s.label}
                aria-label={s.label}
                onClick={() => onChange({ kind: 'symbol', value: s.value })}
              >
                <Icon name={s.value} size={22} style={{ color }} />
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <form
            className="ged-emoji-input"
            onSubmit={(e) => {
              e.preventDefault();
              applyText();
            }}
          >
            <input className="input" placeholder="Emoji eingeben …" value={text} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn" disabled={!text.trim()}>
              Übernehmen
            </button>
          </form>
          <div className="ged-emoji-cats">
            {Object.keys(EMOJI_CATEGORIES).map((c) => (
              <button key={c} type="button" className={c === cat ? 'active' : ''} onClick={() => setCat(c)}>
                {c}
              </button>
            ))}
          </div>
          <div className="ged-emojis">
            {EMOJI_CATEGORIES[cat].map((em) => (
              <button
                key={em}
                type="button"
                className={`ged-emoji${value.kind === 'emoji' && value.value === em ? ' active' : ''}`}
                onClick={() => onChange({ kind: 'emoji', value: em })}
              >
                {em}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Ordner-Auswahl: natives Select (gut auf dem Handy) + "Neuer Ordner …" als Inline-Eingabe */
function FolderSelect({ value, onChange }: { value: ID | null; onChange: (id: ID | null) => void }) {
  const folders = useFolders();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  // Esc bricht ab – ein evtl. folgendes onBlur darf dann nichts mehr anlegen
  const cancelled = useRef(false);
  // gelöschter Ordner zählt als "Ohne Ordner"
  const current = value && folders.some((f) => f.id === value) ? value : '';

  const create = () => {
    const n = name.trim();
    if (n && !cancelled.current) onChange(useStore.getState().addFolder(n));
    setCreating(false);
    setName('');
  };

  if (creating)
    return (
      <div className="ged-folder-new">
        <input
          className="input"
          autoFocus
          placeholder="Name des Ordners"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              create();
            }
            if (e.key === 'Escape') {
              // nur die Eingabe schließen, nicht den ganzen Dialog (siehe safeClose)
              cancelled.current = true;
              setName('');
              setCreating(false);
            }
          }}
          onBlur={create}
          aria-label="Name des neuen Ordners"
        />
      </div>
    );

  return (
    <div className="ged-folder">
      <Icon name="folder" size={14} className="ged-folder-icon" />
      <select
        className="ged-folder-select"
        value={current}
        onChange={(e) => {
          if (e.target.value === '__new') {
            cancelled.current = false;
            setCreating(true);
          } else onChange(e.target.value || null);
        }}
        aria-label="Ordner"
      >
        <option value="">Ohne Ordner</option>
        {folders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
        <option value="__new">＋ Neuer Ordner …</option>
      </select>
      <Icon name="chevronDown" size={13} className="ged-symbol-chev" />
    </div>
  );
}
