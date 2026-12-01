// Suchfeld mit Dropdown: bestehende Aufgabe wählen oder eine neue (erledigte) Aufgabe anlegen.
// Wird von "Arbeit erfassen" und "Zeiteintrag bearbeiten" gemeinsam genutzt.
import { useMemo, useRef, useState } from 'react';
import { useGoals, useTasks } from '../../store/selectors';
import { GoalDot } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { fmt, todayKey } from '../../lib/date';
import type { ID, Task } from '../../lib/types';

export interface TaskChoice {
  taskId: ID | null;
  /** gesetzt, wenn eine neue Aufgabe angelegt werden soll */
  newTitle: string | null;
}

export function TaskPicker({
  value,
  onChange,
  autoFocus,
}: {
  value: TaskChoice;
  onChange: (v: TaskChoice, task: Task | null) => void;
  autoFocus?: boolean;
}) {
  const tasks = useTasks();
  const goals = useGoals();
  const selected = tasks.find((t) => t.id === value.taskId) ?? null;
  const selectedLabel = selected?.title ?? value.newTitle ?? '';
  const [query, setQuery] = useState(selectedLabel);
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  // Ohne Suchtext (oder solange der gewählte Titel drinsteht) die zuletzt geplanten Aufgaben zeigen
  const showAll = !q || query === selectedLabel;
  const matches = useMemo(() => {
    const list = showAll ? tasks : tasks.filter((t) => t.title.toLowerCase().includes(q));
    return [...list].sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? 1 : -1)).slice(0, 7);
  }, [tasks, q, showAll]);
  const canCreate = !!q && !showAll && !tasks.some((t) => t.title.trim().toLowerCase() === q);
  const options: ({ kind: 'task'; task: Task } | { kind: 'create' })[] = [
    ...matches.map((task) => ({ kind: 'task' as const, task })),
    ...(canCreate ? [{ kind: 'create' as const }] : []),
  ];

  const choose = (i: number) => {
    const o = options[i];
    if (!o) return;
    if (o.kind === 'task') {
      onChange({ taskId: o.task.id, newTitle: null }, o.task);
      setQuery(o.task.title);
    } else {
      onChange({ taskId: null, newTitle: query.trim() }, null);
      setQuery(query.trim());
    }
    setOpen(false);
  };

  const close = () => {
    setOpen(false);
    // Freitext ohne Auswahl verwerfen → Feld zeigt wieder die aktuelle Auswahl
    if (!query.trim()) onChange({ taskId: null, newTitle: null }, null);
    else setQuery(selectedLabel);
  };

  const goalOf = (t: Task) => goals.find((g) => g.id === t.goalId) ?? null;
  const today = todayKey();

  return (
    <div className="cal-picker">
      <div className="cal-picker-field">
        <Icon name="search" size={14} />
        <input
          ref={inputRef}
          className="input"
          placeholder="Aufgabe suchen oder erstellen…"
          value={query}
          autoFocus={autoFocus}
          onFocus={(e) => {
            setOpen(true);
            e.currentTarget.select();
          }}
          onBlur={() => setTimeout(close, 120)}
          onChange={(e) => {
            setQuery(e.target.value);
            setHi(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (!open) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHi((h) => Math.min(options.length - 1, h + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHi((h) => Math.max(0, h - 1));
            } else if (e.key === 'Enter' && options.length) {
              // Enter wählt im Dropdown aus, statt das Formular abzuschicken
              e.preventDefault();
              choose(hi);
            }
          }}
          aria-label="Aufgabe"
          aria-expanded={open}
        />
      </div>
      {open && options.length > 0 && (
        <div className="cal-picker-list" role="listbox">
          {options.map((o, i) =>
            o.kind === 'task' ? (
              <button
                key={o.task.id}
                type="button"
                role="option"
                aria-selected={i === hi}
                className={`cal-picker-item${i === hi ? ' hi' : ''}`}
                onMouseEnter={() => setHi(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <GoalDot color={goalOf(o.task)?.color} />
                <span className={`cal-picker-title${o.task.doneAt ? ' done' : ''}`}>{o.task.title}</span>
                <span className="meta">{o.task.date === today ? 'Heute' : fmt(o.task.date, 'd. MMM')}</span>
              </button>
            ) : (
              <button
                key="create"
                type="button"
                role="option"
                aria-selected={i === hi}
                className={`cal-picker-item cal-picker-create${i === hi ? ' hi' : ''}`}
                onMouseEnter={() => setHi(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(i)}
              >
                <Icon name="plus" size={14} />
                <span className="cal-picker-title">„{query.trim()}“ erstellen</span>
                <span className="meta">Neue erledigte Aufgabe</span>
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
