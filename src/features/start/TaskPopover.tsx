// Aufgaben-Popover "···" (Spec 4.5): alle Details einer Aufgabe, mit Autosave.
import { useEffect, useRef, useState } from 'react';
import type { Task } from '../../lib/types';
import { useStore } from '../../store/store';
import { useActiveGoals, useEntries, useGoal, useRecurrences, useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { Floating, GoalDot, SavedIndicator } from '../../components/ui';
import { formatClock, formatHours } from '../../lib/format';
import { isoToKey, mediumDate } from '../../lib/date';
import { entryDurationMs, sumAll } from '../../lib/stats';
import { useNow } from '../../lib/hooks';
import { intervalLabel } from './taskUtils';
import { RecurrenceDialog } from './RecurrenceDialog';
import { RetroCompleteDialog } from './RetroCompleteDialog';

export function TaskPopover({ task, anchor, onClose }: { task: Task; anchor: HTMLElement | null; onClose: () => void }) {
  const goals = useActiveGoals();
  const goal = useGoal(task.goalId);
  const settings = useSettings();
  const recurrence = useRecurrences().find((r) => r.id === task.recurrenceId) ?? null;
  const allEntries = useEntries();
  const entries = allEntries
    .filter((e) => e.taskId === task.id)
    .sort((a, b) => b.start.localeCompare(a.start));
  const hasRunning = entries.some((e) => e.end === null);
  const now = useNow(hasRunning ? 1000 : 60_000);
  const total = sumAll(entries, { nowMs: now });

  const [title, setTitle] = useState(task.title);
  const [recOpen, setRecOpen] = useState(false);
  const [retroOpen, setRetroOpen] = useState(false);
  const dateRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const { updateTask, moveTask, deleteTask, deleteEntry, updateEntry } = useStore.getState();

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const goalList = goal && !goals.some((g) => g.id === goal.id) ? [...goals, goal] : goals;

  const setGoal = (id: string | null) => {
    updateTask(task.id, { goalId: id });
    const running = entries.find((e) => e.end === null);
    if (running) updateEntry(running.id, { goalId: id });
  };

  const openDatePicker = () => {
    const el = dateRef.current;
    if (!el) return;
    // showPicker öffnet den nativen Kalender direkt (moderne Browser); sonst fokussieren
    try {
      el.showPicker();
    } catch {
      el.focus();
    }
  };

  return (
    <Floating anchor={anchor} open onClose={onClose} placement="right-start" width={300} className={recOpen || retroOpen ? 'task-pop under' : 'task-pop'}>
      <div className="task-pop-body" onKeyDown={(e) => e.stopPropagation()}>
        <input
          ref={titleRef}
          className="input task-pop-title"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            if (e.target.value.trim()) updateTask(task.id, { title: e.target.value.trim() });
          }}
          onBlur={() => !title.trim() && setTitle(task.title)}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
          aria-label="Titel"
        />

        <div className="task-pop-field">
          <span className="field-label">Datum</span>
          <button type="button" className="task-pop-row" onClick={openDatePicker}>
            <Icon name="calendar" size={14} />
            <span className="grow">{mediumDate(task.date)}</span>
            <input
              ref={dateRef}
              type="date"
              className="task-pop-date-native"
              value={task.date}
              tabIndex={-1}
              aria-label="Datum wählen"
              onChange={(e) => e.target.value && moveTask(task.id, e.target.value)}
            />
          </button>
        </div>

        <div className="task-pop-field">
          <span className="field-label">Wiederholen</span>
          <button type="button" className="task-pop-row" onClick={() => setRecOpen(true)}>
            <Icon name="repeat" size={14} />
            <span className="grow">{recurrence ? intervalLabel(recurrence) : 'Keine Wiederholung'}</span>
            <Icon name="chevronRight" size={14} />
          </button>
        </div>

        <div className="task-pop-field">
          <span className="field-label">Ziel</span>
          <div className="task-pop-goals">
            <button type="button" className="task-pop-goal" onClick={() => setGoal(null)}>
              <GoalDot color={null} />
              <span className="grow">Kein Ziel</span>
              {task.goalId === null && <Icon name="check" size={14} />}
            </button>
            {goalList.map((g) => (
              <button key={g.id} type="button" className="task-pop-goal" onClick={() => setGoal(g.id)}>
                <GoalDot color={g.color} />
                <span className="grow">{g.title}</span>
                {task.goalId === g.id && <Icon name="check" size={14} />}
              </button>
            ))}
          </div>
        </div>

        <div className="task-pop-field">
          <span className="field-label">Erfasste Zeit</span>
          <div className="task-pop-total">
            <span className="tabular">{formatHours(total, settings.hourFormat)}</span> insgesamt
          </div>
          {/* Nachträglich: offene Aufgabe als erledigt mit Uhrzeit eintragen, erledigte nur Zeit ergänzen */}
          <button type="button" className={`task-pop-retro${task.doneAt ? '' : ' primary'}`} onClick={() => setRetroOpen(true)}>
            <Icon name={task.doneAt ? 'clock' : 'check'} size={14} strokeWidth={task.doneAt ? undefined : 2} />
            <span className="grow">{task.doneAt ? 'Zeit nachtragen' : 'Als erledigt nachtragen'}</span>
            <Icon name="chevronRight" size={14} />
          </button>
          {entries.length > 0 && (
            <ul className="task-pop-entries">
              {entries.slice(0, 30).map((e) => (
                <li key={e.id}>
                  <span className="when">{mediumDate(isoToKey(e.start))}</span>
                  <span className="tabular range">
                    {formatClock(new Date(e.start), settings.clockFormat, true)} –{' '}
                    {e.end ? formatClock(new Date(e.end), settings.clockFormat, true) : 'läuft'}
                  </span>
                  <span className="tabular dur">{formatHours(entryDurationMs(e, now), settings.hourFormat)}</span>
                  {e.end && (
                    <button
                      type="button"
                      className="task-pop-entry-del"
                      title="Eintrag löschen"
                      aria-label="Eintrag löschen"
                      onClick={() => {
                        deleteEntry(e.id);
                        useUI.getState().showToast('Zeiteintrag gelöscht', { undo: true });
                      }}
                    >
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="task-pop-foot">
          <button
            type="button"
            className="btn btn-danger task-pop-delete"
            onClick={() => {
              onClose();
              deleteTask(task.id);
              useUI.getState().showToast('Aufgabe gelöscht', { undo: true });
            }}
          >
            <Icon name="trash" size={14} /> Aufgabe löschen
          </button>
          <SavedIndicator />
        </div>
      </div>
      <RecurrenceDialog task={task} recurrence={recurrence} open={recOpen} onClose={() => setRecOpen(false)} />
      <RetroCompleteDialog
        task={task}
        open={retroOpen}
        onClose={() => setRetroOpen(false)}
        onDone={task.doneAt ? undefined : onClose}
      />
    </Floating>
  );
}
