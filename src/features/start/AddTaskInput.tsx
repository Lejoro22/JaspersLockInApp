// Eingabefeld zum Anlegen von Aufgaben – mit Hashtag-Mechanik für Ziele (Spec 4.2)
// und Oben/Unten-Umschalter im Feld.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DateKey, ID, InsertPosition } from '../../lib/types';
import { useStore } from '../../store/store';
import { useActiveGoals, useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { Floating, GoalDot } from '../../components/ui';
import { parseHashInput } from './taskUtils';

interface Props {
  date: DateKey;
  /**
   * goal  = Ziel-Aufgaben: Enter hängt " #" an und öffnet die Ziel-Auswahl
   * other = Sonstiges / Plan: Enter legt direkt an; "#Ziel" funktioniert trotzdem
   */
  mode: 'goal' | 'other';
  placeholder?: string;
  compact?: boolean;
  /** auf das Kürzel N reagieren (Feld fokussieren) */
  listenNewTask?: boolean;
  /** welche Einstellung der Oben/Unten-Umschalter steuert */
  positionSetting?: 'insertGoalTasks' | 'insertOtherTasks';
  onCreated?: (id: ID, goalId: ID | null) => void;
}

export function AddTaskInput({
  date,
  mode,
  placeholder = 'Aufgabe hinzufügen…',
  compact,
  listenNewTask,
  positionSetting = mode === 'goal' ? 'insertGoalTasks' : 'insertOtherTasks',
  onCreated,
}: Props) {
  const goals = useActiveGoals();
  const settings = useSettings();
  const position: InsertPosition = settings[positionSetting];
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [wrapEl, setWrapEl] = useState<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const signal = useUI((s) => s.newTaskSignal);
  const firstSignal = useRef(signal);

  // Kürzel N: Feld fokussieren (nur Änderungen nach dem Mount, nicht den Startwert)
  useEffect(() => {
    if (!listenNewTask || signal === firstSignal.current) return;
    inputRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    inputRef.current?.focus({ preventScroll: true });
  }, [signal, listenNewTask]);

  const { title, hash } = parseHashInput(value);
  const matches = useMemo(() => {
    if (hash === null) return [];
    const q = hash.toLowerCase();
    return goals.filter((g) => g.title.toLowerCase().includes(q));
  }, [goals, hash]);
  const menuOpen = focused && hash !== null && goals.length > 0;

  useEffect(() => setHighlight(0), [hash]);

  const create = (goalId: ID | null, t: string) => {
    if (!t.trim()) return;
    const id = useStore.getState().addTask({ title: t, goalId, date, position });
    setValue('');
    onCreated?.(id, goalId);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Einzeltasten-Kürzel der App sollen beim Tippen nicht auslösen
    e.stopPropagation();
    if (e.key === 'ArrowDown' && menuOpen && matches.length) {
      e.preventDefault();
      setHighlight((h) => (h + 1) % matches.length);
    } else if (e.key === 'ArrowUp' && menuOpen && matches.length) {
      e.preventDefault();
      setHighlight((h) => (h - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (e.nativeEvent.isComposing) return;
      if (hash !== null) {
        const g = matches[highlight];
        if (g) create(g.id, title);
        // kein passendes Ziel: im Sonstiges-Feld den ganzen Text als Aufgabe ohne Ziel anlegen
        else if (mode === 'other') create(null, value.trim());
        return;
      }
      if (!value.trim()) return;
      if (mode === 'goal' && goals.length > 0) {
        // Hashtag-Mechanik: " #" anhängen → Ziel-Dropdown öffnet sich
        setValue(value.replace(/\s+$/, '') + ' #');
      } else create(null, value);
    } else if (e.key === 'Escape') {
      if (hash !== null) {
        // Ziel-Auswahl abbrechen: das angehängte "#…" wieder entfernen
        setValue(title);
      } else {
        setValue('');
        inputRef.current?.blur();
      }
    } else if (e.key === 'Tab' && menuOpen && matches[highlight]) {
      // Tab vervollständigt den Zielnamen
      e.preventDefault();
      setValue(`${title} #${matches[highlight].title}`);
    }
  };

  const setPosition = (p: InsertPosition) => useStore.getState().updateSettings({ [positionSetting]: p });

  return (
    <div ref={setWrapEl} className={`add-task${compact ? ' compact' : ''}${focused ? ' focused' : ''}`}>
      <Icon name="plus" size={14} className="add-task-plus" />
      <input
        ref={inputRef}
        className="add-task-input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => setValue(e.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={onKeyDown}
        // Drag & Drop der umgebenden Spalte nicht auslösen
        onPointerDown={(e) => e.stopPropagation()}
        aria-label={placeholder}
        enterKeyHint="done"
      />
      {/* onMouseDown preventDefault: Klick auf den Umschalter nimmt dem Feld nicht den Fokus */}
      <div className="add-task-pos" onMouseDown={(e) => e.preventDefault()} role="radiogroup" aria-label="Einfügeposition">
        <button
          type="button"
          role="radio"
          aria-checked={position === 'top'}
          className={position === 'top' ? 'active' : ''}
          onClick={() => setPosition('top')}
          title="Neue Aufgaben oben einfügen"
        >
          <Icon name="toTop" size={13} />
          {!compact && <span>Oben</span>}
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={position === 'bottom'}
          className={position === 'bottom' ? 'active' : ''}
          onClick={() => setPosition('bottom')}
          title="Neue Aufgaben unten einfügen"
        >
          <Icon name="toBottom" size={13} />
          {!compact && <span>Unten</span>}
        </button>
      </div>

      <Floating anchor={wrapEl} open={menuOpen} onClose={() => setFocused(false)} width={compact ? 220 : 260}>
        <div className="menu add-task-menu" onMouseDown={(e) => e.preventDefault()}>
          <div className="menu-heading">Ziel wählen</div>
          {matches.length === 0 ? (
            <div className="add-task-nomatch">{mode === 'other' ? 'Kein passendes Ziel – Enter legt ohne Ziel an' : 'Kein passendes Ziel'}</div>
          ) : (
            matches.map((g, i) => (
              <button
                key={g.id}
                type="button"
                className={`menu-item${i === highlight ? ' hl' : ''}`}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => {
                  create(g.id, title);
                  inputRef.current?.focus();
                }}
              >
                <span className="menu-item-label">
                  <GoalDot color={g.color} /> {g.title}
                </span>
                {i === highlight && <span className="add-task-enter">↵</span>}
              </button>
            ))
          )}
        </div>
      </Floating>
    </div>
  );
}
