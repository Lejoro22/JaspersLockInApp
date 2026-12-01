// Befehlsleiste (Ctrl+K): Suchfeld + Liste von Befehlen, Zielen und Aufgaben.
// Tastatur: ↑/↓ wählen, Enter ausführen, Esc schließt (im Untermenü: zurück).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { Icon, type IconName } from '../../components/Icon';
import { GoalDot, Kbd } from '../../components/ui';
import { useUI } from '../../store/ui';
import { useActiveGoals, useFolders, useSettings, useTasks } from '../../store/selectors';
import { useStore } from '../../store/store';
import { useGoalsUI } from '../goals/goalsUI';
import { NAV } from '../../layout/Header';
import { modKey } from '../../lib/hooks';
import { addDaysKey, fmt, todayKey } from '../../lib/date';
import { PLAN_LAYOUTS, newTask, setPlanLayout, switchTheme, toggleOther } from './actions';
import './command.css';

interface Item {
  id: string;
  group: string;
  label: string;
  /** zusätzliche Suchbegriffe */
  keywords?: string;
  icon?: ReactNode;
  kbd?: string;
  /** Text rechts (z. B. Datum) */
  meta?: string;
  /** öffnet ein Untermenü statt etwas auszuführen */
  submenu?: boolean;
  active?: boolean;
  run: () => void;
}

/**
 * Normalisiert für die Suche: klein, ohne Akzente, Umlaute vereinheitlicht.
 * So findet "ruck", "rueck" und "rück" gleichermaßen "Rückblick".
 */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ä/g, 'a')
    .replace(/ö/g, 'o')
    .replace(/ü/g, 'u')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/(a|o|u)e/g, '$1');
}

/** Punktzahl für einen Treffer (0 = kein Treffer). Höher = besser. */
export function score(text: string, query: string): number {
  if (!query) return 1;
  const t = normalize(text);
  const q = normalize(query.trim());
  if (!q) return 1;
  if (t.startsWith(q)) return 4;
  if (t.includes(' ' + q)) return 3;
  if (t.includes(q)) return 2;
  // alle Wörter der Suche kommen vor (Reihenfolge egal)
  const words = q.split(/\s+/);
  if (words.length > 1 && words.every((w) => t.includes(w))) return 1.5;
  // "fuzzy": Buchstaben in Reihenfolge (z. B. "wrb" → "Wochenrückblick")
  if (q.length >= 2) {
    let i = 0;
    for (const ch of t) if (ch === q[i]) i++;
    if (i === q.length) return 0.5;
  }
  return 0;
}

const ic = (name: IconName) => <Icon name={name} size={15} />;

export function CommandBar() {
  const open = useUI((s) => s.commandOpen);
  if (!open) return null;
  return <CommandPanel />;
}

function CommandPanel() {
  const ui = useUI.getState();
  const close = () => useUI.getState().setCommandOpen(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const settings = useSettings();
  const goals = useActiveGoals();
  const folders = useFolders();
  const tasks = useTasks();
  const [query, setQuery] = useState('');
  const [sub, setSub] = useState<null | 'planLayout'>(null);
  const [index, setIndex] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  /** Befehl ausführen und Leiste schließen */
  const exec = (fn: () => void) => () => {
    close();
    fn();
  };
  const go = (to: string) => exec(() => navigate(to));

  const items: Item[] = useMemo(() => {
    if (sub === 'planLayout') {
      return PLAN_LAYOUTS.map((l) => ({
        id: 'pl-' + l.value,
        group: 'PLANLAYOUT',
        label: l.label,
        active: settings.planLayout === l.value,
        icon: ic('layout'),
        run: exec(() => setPlanLayout(l.value)),
      }));
    }
    const list: Item[] = [
      { id: 'new-task', group: 'AKTIONEN', label: 'Neue Aufgabe', keywords: 'erstellen hinzufügen', icon: ic('plus'), kbd: 'N', run: exec(() => newTask(navigate, pathname)) },
      { id: 'recurring', group: 'AKTIONEN', label: 'Wiederkehrende Aufgaben', keywords: 'wiederholung serie', icon: ic('repeat'), run: exec(() => ui.setRecurringListOpen(true)) },
      {
        id: 'other',
        group: 'AKTIONEN',
        label: 'Sonstige Aufgaben ein-/ausblenden',
        keywords: 'sonstiges anzeigen verstecken',
        icon: ic(settings.showOther ? 'eyeOff' : 'eye'),
        kbd: 'V',
        run: exec(toggleOther),
      },
      { id: 'new-goal', group: 'AKTIONEN', label: 'Neues Ziel', keywords: 'ziel erstellen', icon: ic('target'), run: exec(() => ui.openGoalEditor('new')) },
      {
        id: 'new-folder',
        group: 'AKTIONEN',
        label: 'Neuer Ordner',
        keywords: 'ordner kategorie ziele gruppe',
        icon: ic('folder'),
        // Ordner anlegen, zur Ziele-Seite springen und den Namen direkt bearbeitbar machen
        run: exec(() => {
          const id = useStore.getState().addFolder('Neuer Ordner');
          useGoalsUI.getState().setTab('active');
          useGoalsUI.getState().setRenameFolder(id);
          navigate('/ziele');
        }),
      },
      { id: 'shortcuts', group: 'AKTIONEN', label: 'Tastenkürzel', keywords: 'hilfe tastatur shortcuts', icon: ic('keyboard'), kbd: '?', run: exec(() => ui.setShortcutsOpen(true)) },
      { id: 'theme', group: 'AKTIONEN', label: 'Design wechseln', keywords: 'hell dunkel theme farbe', icon: ic(document.documentElement.dataset.theme === 'light' ? 'moon' : 'sun'), run: exec(switchTheme) },
      {
        id: 'plan-layout',
        group: 'AKTIONEN',
        label: 'Planlayout ändern',
        keywords: 'kompakt breit spalten',
        icon: ic('layout'),
        submenu: true,
        run: () => {
          setSub('planLayout');
          setQuery('');
          setIndex(Math.max(0, PLAN_LAYOUTS.findIndex((l) => l.value === settings.planLayout)));
        },
      },
      ...NAV.map((n) => ({
        id: 'go-' + n.to,
        group: 'GEHE ZU',
        label: n.to === '/weekly-review' ? 'Wochenrückblick' : n.label,
        keywords: n.to === '/weekly-review' ? 'rückblick' : n.to === '/' ? 'heute' : undefined,
        icon: ic(n.icon as IconName),
        kbd: n.key,
        run: go(n.to),
      })),
      { id: 'go-settings', group: 'GEHE ZU', label: 'Einstellungen', keywords: 'präferenzen optionen backup export', icon: ic('settings'), kbd: `${modKey}+,`, run: go('/settings') },
      // Ziele nach Ordner sortiert (Ordner-Reihenfolge, "Ohne Ordner" zuletzt), Ordnername rechts
      ...goals
        .map((g) => ({ g, f: folders.find((x) => x.id === g.folderId) }))
        .sort((a, b) => (a.f ? folders.indexOf(a.f) : 1e9) - (b.f ? folders.indexOf(b.f) : 1e9))
        .map(({ g, f }) => ({
          id: 'goal-' + g.id,
          group: 'ZIELE',
          label: g.title || 'Ohne Titel',
          keywords: f?.name,
          meta: f?.name,
          icon: (
            <span className="cmd-dot">
              <GoalDot color={g.color} size={8} />
            </span>
          ),
          run: exec(() => ui.openGoalEditor(g.id)),
        })),
    ];
    // Aufgaben nur bei Suchtext – sonst wäre die Liste zu lang
    if (query.trim()) {
      const today = todayKey();
      const goalById = new Map(goals.map((g) => [g.id, g]));
      list.push(
        ...tasks
          .filter((t) => !t.doneAt && t.title)
          .sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? -1 : 1))
          .map((t) => ({
            id: 'task-' + t.id,
            group: 'AUFGABEN',
            label: t.title,
            icon: (
              <span className="cmd-dot">
                <GoalDot color={t.goalId ? goalById.get(t.goalId)?.color : null} size={8} />
              </span>
            ),
            meta: t.date === today ? 'Heute' : t.date === addDaysKey(today, 1) ? 'Morgen' : fmt(t.date, 'EEE, d. MMM'),
            run: exec(() => {
              // Heutige Aufgaben öffnen sich auf Start, alle anderen im Wochenplan
              navigate(t.date === today ? '/' : '/plan');
              useUI.getState().setOpenTask(t.id);
            }),
          })),
      );
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, settings.planLayout, settings.showOther, goals, folders, tasks, query, pathname]);

  // Filtern + innerhalb der Gruppe nach Punktzahl sortieren (Gruppen-Reihenfolge bleibt)
  const visible = useMemo(() => {
    const q = query.trim();
    const groups: string[] = [];
    const byGroup = new Map<string, { item: Item; s: number }[]>();
    for (const item of items) {
      const s = Math.max(score(item.label, q), item.keywords ? score(item.keywords, q) * 0.8 : 0);
      if (s <= 0) continue;
      if (!byGroup.has(item.group)) {
        byGroup.set(item.group, []);
        groups.push(item.group);
      }
      byGroup.get(item.group)!.push({ item, s });
    }
    return groups.map((g) => {
      let arr = byGroup.get(g)!;
      if (q) arr = [...arr].sort((a, b) => b.s - a.s);
      if (g === 'AUFGABEN') arr = arr.slice(0, 8);
      return { group: g, items: arr.map((x) => x.item) };
    });
  }, [items, query]);

  const flat = useMemo(() => visible.flatMap((g) => g.items), [visible]);

  // Auswahl im gültigen Bereich halten, wenn sich die Liste ändert
  useEffect(() => {
    if (index >= flat.length) setIndex(Math.max(0, flat.length - 1));
  }, [flat.length, index]);

  // markierten Eintrag sichtbar halten
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [index, sub]);

  useEffect(() => {
    inputRef.current?.focus();
  }, [sub]);

  const back = () => {
    setSub(null);
    setQuery('');
    setIndex(0);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIndex((i) => (flat.length ? (i + 1) % flat.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setIndex((i) => (flat.length ? (i - 1 + flat.length) % flat.length : 0));
    } else if (e.key === 'Home' && !query) {
      e.preventDefault();
      setIndex(0);
    } else if (e.key === 'End' && !query) {
      e.preventDefault();
      setIndex(flat.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      flat[index]?.run();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      if (sub) back();
      else close();
    } else if (e.key === 'Backspace' && sub && !query) {
      e.preventDefault();
      back();
    } else if (e.key === 'ArrowRight' && flat[index]?.submenu && inputRef.current?.selectionStart === query.length) {
      e.preventDefault();
      flat[index].run();
    } else if (e.key === 'ArrowLeft' && sub && !query) {
      e.preventDefault();
      back();
    }
  };

  let n = -1;
  return createPortal(
    <div className="scrim cmd-scrim" onPointerDown={(e) => e.target === e.currentTarget && close()}>
      <div className="cmd" role="dialog" aria-modal="true" aria-label="Befehlsleiste">
        {sub && (
          <div className="cmd-crumbs">
            <button type="button" className="cmd-crumb-back" onClick={back}>
              <Icon name="chevronLeft" size={13} /> Befehlsleiste
            </button>
            <Icon name="chevronRight" size={12} />
            <span className="cmd-crumb-current">Planlayout</span>
          </div>
        )}
        <div className="cmd-search">
          <Icon name="search" size={16} />
          <input
            ref={inputRef}
            className="cmd-input"
            placeholder={sub ? 'Planlayout wählen…' : 'Befehl eingeben oder suchen…'}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={onKeyDown}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={flat[index] ? `cmd-${flat[index].id}` : undefined}
            autoComplete="off"
            spellCheck={false}
          />
          <Kbd>esc</Kbd>
        </div>
        <div className="cmd-list" id="cmd-list" role="listbox" ref={listRef}>
          {flat.length === 0 && <div className="cmd-empty">Keine Treffer für „{query}“</div>}
          {visible.map((g) => (
            <div key={g.group} className="cmd-group" role="group" aria-label={g.group}>
              <div className="cmd-group-title">{g.group}</div>
              {g.items.map((item) => {
                n++;
                const i = n;
                return (
                  <div
                    key={item.id}
                    id={`cmd-${item.id}`}
                    data-index={i}
                    role="option"
                    aria-selected={i === index}
                    className={`cmd-item${i === index ? ' selected' : ''}`}
                    // onMouseMove statt onMouseEnter: sonst springt die Auswahl beim Scrollen mit der Tastatur
                    onMouseMove={() => i !== index && setIndex(i)}
                    onClick={() => item.run()}
                  >
                    <span className="cmd-icon">{item.icon}</span>
                    <span className="cmd-label">{item.label}</span>
                    {item.meta && <span className="cmd-meta">{item.meta}</span>}
                    {item.active && <Icon name="check" size={14} className="cmd-check" />}
                    {item.kbd && <Kbd>{item.kbd}</Kbd>}
                    {item.submenu && <Icon name="chevronRight" size={14} className="cmd-chevron" />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <div className="cmd-foot">
          <span>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> auswählen
          </span>
          <span>
            <Kbd>↵</Kbd> ausführen
          </span>
          <span>
            <Kbd>esc</Kbd> {sub ? 'zurück' : 'schließen'}
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
}
