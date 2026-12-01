// Aufgabenkarte (Spec 4.2) – wird auf Start und im Plan (compact) verwendet.
import { memo, useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Task } from '../../lib/types';
import { useStore, OTHER_COLOR } from '../../store/store';
import { useActiveGoals, useGoal, useRunningEntry, useEntries } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { Floating, GoalChip, GoalMenu } from '../../components/ui';
import { useNow } from '../../lib/hooks';
import { formatHM, formatTimer } from '../../lib/format';
import { sumAll } from '../../lib/stats';
import { fmt, todayKey, diffDays } from '../../lib/date';
import { recentlyDragged } from './taskUtils';
import { TaskPopover } from './TaskPopover';
import './start.css';

interface Props {
  task: Task;
  /** schmalere Variante für die Plan-Spalten */
  compact?: boolean;
  /** kleinen Datums-Hinweis zeigen (überfällige Aufgaben auf Start) */
  showDate?: boolean;
}

/** Laufende Zeit – eigene Komponente, damit nur sie jede Sekunde neu rendert, nicht die ganze Karte */
function RunningTime({ baseMs, start }: { baseMs: number; start: string }) {
  const now = useNow(1000);
  return <span className="task-time running tabular">{formatTimer(baseMs + Math.max(0, now - new Date(start).getTime()))}</span>;
}

function overdueLabel(date: string) {
  const d = diffDays(todayKey(), date);
  if (d === 1) return 'Gestern';
  return fmt(date, 'd. MMM');
}

export const TaskCard = memo(function TaskCard({ task, compact, showDate }: Props) {
  const goal = useGoal(task.goalId);
  const goals = useActiveGoals();
  const running = useRunningEntry();
  const entries = useEntries();
  const isRunning = running?.taskId === task.id;
  const openTaskId = useUI((s) => s.openTaskId);
  const setOpenTask = useUI((s) => s.setOpenTask);
  const setHoveredTask = useUI((s) => s.setHoveredTask);
  const { updateTask, toggleTaskDone, toggleTimer } = useStore.getState();

  const [cardEl, setCardEl] = useState<HTMLDivElement | null>(null);
  const [chipEl, setChipEl] = useState<HTMLElement | null>(null);
  const [goalMenuOpen, setGoalMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const color = goal?.color ?? OTHER_COLOR;
  const done = !!task.doneAt;
  // Erfasste Zeit ohne den gerade laufenden Eintrag (der wird live addiert)
  const baseMs = sumAll(entries.filter((e) => e.taskId === task.id && e.end !== null));

  const commitTitle = () => {
    const t = draft.trim();
    if (t && t !== task.title) updateTask(task.id, { title: t });
    else setDraft(task.title);
    setEditing(false);
  };

  // Ziel-Liste: aktive Ziele + ggf. das aktuelle (falls es schon abgeschlossen ist)
  const menuGoals = goal && !goals.some((g) => g.id === goal.id) ? [...goals, goal] : goals;

  const cls = ['task-card', compact && 'compact', isRunning && 'running', done && 'done', openTaskId === task.id && 'open']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={setCardEl}
      className={cls}
      style={{ '--goal': color } as CSSProperties}
      onMouseEnter={() => setHoveredTask(task.id)}
      onMouseLeave={() => {
        if (useUI.getState().hoveredTaskId === task.id) setHoveredTask(null);
      }}
      data-task-id={task.id}
    >
      {editing ? (
        <input
          ref={inputRef}
          className="task-title-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitTitle}
          // verhindert, dass Drag & Drop beim Markieren von Text startet
          onPointerDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') commitTitle();
            if (e.key === 'Escape') {
              setDraft(task.title);
              setEditing(false);
            }
          }}
        />
      ) : (
        <div
          className="task-title"
          onClick={() => {
            if (recentlyDragged()) return;
            setDraft(task.title);
            setEditing(true);
          }}
          title="Klicken zum Bearbeiten"
        >
          {task.title}
        </div>
      )}

      <div className="task-row">
        <button
          type="button"
          className={`task-check${done ? ' checked' : ''}`}
          onClick={() => toggleTaskDone(task.id)}
          title={done ? 'Wieder öffnen (X)' : 'Abhaken (X)'}
          aria-label={done ? 'Wieder öffnen' : 'Abhaken'}
        >
          <Icon name="check" size={11} strokeWidth={2.6} />
        </button>
        <span ref={setChipEl} className="task-chip-wrap">
          <GoalChip goal={goal} onClick={() => setGoalMenuOpen((v) => !v)} />
        </span>
        <button
          type="button"
          className={`task-timer${isRunning ? ' on' : ''}`}
          onClick={() => toggleTimer(task.id)}
          title={isRunning ? 'Timer anhalten (Leertaste)' : 'Timer starten (Leertaste)'}
          aria-label={isRunning ? 'Timer anhalten' : 'Timer starten'}
        >
          <Icon name={isRunning ? 'pause' : 'play'} size={12} />
        </button>
        {isRunning && running ? (
          <RunningTime baseMs={baseMs} start={running.start} />
        ) : baseMs >= 60_000 ? (
          <span className="task-time tabular">{formatHM(baseMs)}</span>
        ) : null}
        {showDate && !done && task.date < todayKey() && (
          <span className="task-overdue" title="Überfällig">
            <Icon name="calendar" size={11} /> {overdueLabel(task.date)}
          </span>
        )}
        {task.recurrenceId && !compact && (
          <span className="task-repeat" title="Wiederkehrende Aufgabe">
            <Icon name="repeat" size={11} />
          </span>
        )}
      </div>

      <button
        type="button"
        className="task-more"
        onClick={() => setOpenTask(openTaskId === task.id ? null : task.id)}
        aria-label="Aufgabe bearbeiten"
        title="Details"
      >
        <Icon name="more" size={15} />
      </button>

      <Floating anchor={chipEl} open={goalMenuOpen} onClose={() => setGoalMenuOpen(false)}>
        <GoalMenu
          goals={menuGoals}
          value={task.goalId}
          onSelect={(id) => {
            updateTask(task.id, { goalId: id });
            // laufender Timer zählt ab jetzt auf das neue Ziel
            if (isRunning && running) useStore.getState().updateEntry(running.id, { goalId: id });
            setGoalMenuOpen(false);
          }}
        />
      </Floating>

      {openTaskId === task.id && <TaskPopover task={task} anchor={cardEl} onClose={() => setOpenTask(null)} />}
    </div>
  );
});
