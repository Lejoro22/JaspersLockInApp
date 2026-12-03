// Dialog "Arbeit erfassen": nachträglich einen Zeiteintrag anlegen (auch per Ziehen im Kalender).
import { useState, type FormEvent } from 'react';
import { useStore } from '../../store/store';
import { useActiveGoals, useGoals } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Dialog, Floating, GoalChip, GoalMenu } from '../../components/ui';
import { Icon } from '../../components/Icon';
import type { DateKey, ID } from '../../lib/types';
import { TaskPicker, type TaskChoice } from './TaskPicker';
import { combine } from './calUtil';
import { PauseField } from './PauseField';

export interface LogWorkInitial {
  date: DateKey;
  start: string;
  end: string;
}

export function LogWorkDialog({ initial, onClose }: { initial: LogWorkInitial; onClose: () => void }) {
  const goals = useGoals();
  const activeGoals = useActiveGoals();
  const [choice, setChoice] = useState<TaskChoice>({ taskId: null, newTitle: null });
  const [goalId, setGoalId] = useState<ID | null>(null);
  const [date, setDate] = useState(initial.date);
  const [start, setStart] = useState(initial.start);
  const [end, setEnd] = useState(initial.end);
  const [pauseMin, setPauseMin] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [goalAnchor, setGoalAnchor] = useState<HTMLElement | null>(null);

  const goal = goals.find((g) => g.id === goalId) ?? null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const s = combine(date, start);
    let en = combine(date, end);
    if (!s || !en) return setError('Bitte Datum, Beginn und Ende angeben.');
    // "Ende 00:00" bei Beginn am Abend = Mitternacht des Folgetags
    if (end === '00:00' && start !== '00:00') en = new Date(en.getTime() + 86_400_000);
    if (en <= s) return setError('Das Ende muss nach dem Beginn liegen.');
    if (en.getTime() > Date.now() + 60_000) return setError('Arbeit in der Zukunft kann nicht erfasst werden.');
    if (pauseMin * 60_000 >= en.getTime() - s.getTime()) return setError('Die Pause ist länger als der Zeitraum.');

    const store = useStore.getState();
    let taskId = choice.taskId;
    if (!taskId && choice.newTitle) {
      // neue Aufgabe gilt als erledigt – die Arbeit ist ja schon getan
      taskId = store.addTask({ title: choice.newTitle, goalId, date, doneAt: en.toISOString() });
    }
    store.addEntry({ taskId, goalId, start: s.toISOString(), end: en.toISOString(), ...(pauseMin > 0 && { pauseMin }) });
    useUI.getState().showToast('Arbeit erfasst');
    onClose();
  };

  return (
    <Dialog open onClose={onClose} width={460} labelledBy="cal-log-title">
      <form onSubmit={submit}>
        <div className="dialog-head">
          <h2 className="dialog-title" id="cal-log-title">
            Arbeit erfassen
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="dialog-body">
          <div>
            <label className="field-label">Aufgabe</label>
            <TaskPicker
              value={choice}
              autoFocus
              onChange={(v, task) => {
                setChoice(v);
                // Ziel der gewählten Aufgabe übernehmen
                if (task) setGoalId(task.goalId);
              }}
            />
          </div>
          <div className="cal-fields">
            <div className="cal-field-date">
              <label className="field-label" htmlFor="cal-log-date">
                Datum
              </label>
              <input id="cal-log-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="cal-log-start">
                Beginn
              </label>
              <input id="cal-log-start" className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="cal-log-end">
                Ende
              </label>
              <input id="cal-log-end" className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          <PauseField id="cal-log-pause" value={pauseMin} onChange={setPauseMin} />
          <div>
            <label className="field-label">Ziel</label>
            <GoalChip goal={goal} bordered onClick={(e) => setGoalAnchor(e.currentTarget)} />
            <Floating anchor={goalAnchor} open={!!goalAnchor} onClose={() => setGoalAnchor(null)}>
              <GoalMenu
                goals={activeGoals}
                value={goalId}
                onSelect={(id) => {
                  setGoalId(id);
                  setGoalAnchor(null);
                }}
              />
            </Floating>
          </div>
          {error && <div className="cal-error">{error}</div>}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="btn btn-primary">
            Arbeit erfassen
          </button>
        </div>
      </form>
    </Dialog>
  );
}
