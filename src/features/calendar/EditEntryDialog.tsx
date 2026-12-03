// Dialog "Zeiteintrag bearbeiten": Aufgabe, Ziel, Zeitraum, Pause ändern oder Eintrag löschen.
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../../store/store';
import { useActiveGoals, useGoals, useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Dialog, GoalDot } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { formatHours } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import type { ID, TimeEntry } from '../../lib/types';
import { TaskPicker, type TaskChoice } from './TaskPicker';
import { combine, dateKeyOf, hhmm } from './calUtil';
import { PauseField } from './PauseField';

export function EditEntryDialog({ entry, onClose }: { entry: TimeEntry; onClose: () => void }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const goals = useGoals();
  const activeGoals = useActiveGoals();
  const nowMs = useNow(15_000);
  const running = entry.end === null;
  const s0 = new Date(entry.start);
  const e0 = entry.end ? new Date(entry.end) : new Date();

  const [choice, setChoice] = useState<TaskChoice>({ taskId: entry.taskId, newTitle: null });
  const [goalId, setGoalId] = useState<ID | null>(entry.goalId);
  const [date, setDate] = useState(dateKeyOf(s0));
  const [start, setStart] = useState(hhmm(s0));
  const [endDate, setEndDate] = useState(dateKeyOf(e0));
  const [end, setEnd] = useState(hhmm(e0));
  const [multiDay, setMultiDay] = useState(dateKeyOf(s0) !== dateKeyOf(e0));
  const [pauseMin, setPauseMin] = useState(entry.pauseMin ?? 0);
  const [error, setError] = useState<string | null>(null);

  // Ziel-Chips: aktive Ziele + ggf. das (abgeschlossene) Ziel des Eintrags
  const chipGoals = activeGoals.some((g) => g.id === entry.goalId)
    ? activeGoals
    : [...activeGoals, ...goals.filter((g) => g.id === entry.goalId)];

  // Zeitraum aus den Feldern berechnen (für Dauer-Anzeige und Speichern)
  const s = combine(date, start);
  const en = running ? new Date(nowMs) : combine(multiDay ? endDate : date, end);
  const spanMs = s && en ? en.getTime() - s.getTime() : 0;
  const durationMs = spanMs - pauseMin * 60_000;

  const save = (ev: FormEvent) => {
    ev.preventDefault();
    if (!s || !en) return setError('Bitte Datum und Uhrzeiten angeben.');
    if (en <= s) return setError(running ? 'Der Beginn muss in der Vergangenheit liegen.' : 'Das Ende muss nach dem Beginn liegen.');
    if (!running && en.getTime() > Date.now() + 60_000) return setError('Das Ende darf nicht in der Zukunft liegen.');
    if (pauseMin > 0 && durationMs <= 0) return setError('Die Pause ist länger als der Zeitraum.');
    const store = useStore.getState();
    let taskId = choice.taskId;
    if (!taskId && choice.newTitle) {
      taskId = store.addTask({ title: choice.newTitle, goalId, date, doneAt: en.toISOString() });
    }
    store.updateEntry(entry.id, {
      taskId,
      goalId,
      start: s.toISOString(),
      end: running ? null : en.toISOString(),
      pauseMin: pauseMin > 0 ? pauseMin : undefined,
    });
    useUI.getState().showToast('Zeiteintrag gespeichert');
    onClose();
  };

  const remove = () => {
    useStore.getState().deleteEntry(entry.id);
    useUI.getState().showToast('Zeiteintrag gelöscht', { undo: true });
    onClose();
  };

  const openTask = () => {
    if (!choice.taskId) return;
    onClose();
    navigate('/');
    useUI.getState().setOpenTask(choice.taskId);
  };

  return (
    <Dialog open onClose={onClose} width={480} labelledBy="cal-edit-title">
      <form onSubmit={save}>
        <div className="dialog-head">
          <h2 className="dialog-title" id="cal-edit-title">
            Zeiteintrag bearbeiten
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="dialog-body">
          <div>
            <label className="field-label">Aufgabe</label>
            <div className="cal-task-row">
              <TaskPicker
                value={choice}
                onChange={(v, task) => {
                  setChoice(v);
                  if (task) setGoalId(task.goalId);
                }}
              />
              <button
                type="button"
                className="icon-btn cal-open-task"
                onClick={openTask}
                disabled={!choice.taskId}
                title="Aufgabe öffnen"
                aria-label="Aufgabe öffnen"
              >
                <Icon name="arrowUpRight" size={15} />
              </button>
            </div>
          </div>
          <div>
            <label className="field-label">Ziel</label>
            <div className="cal-goal-chips">
              <button type="button" className={`cal-goal-chip${goalId === null ? ' on' : ''}`} onClick={() => setGoalId(null)}>
                <GoalDot color={null} /> Kein Ziel
              </button>
              {chipGoals.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  className={`cal-goal-chip${goalId === g.id ? ' on' : ''}`}
                  onClick={() => setGoalId(g.id)}
                >
                  <GoalDot color={g.color} /> {g.title}
                </button>
              ))}
            </div>
          </div>
          <div className={`cal-fields${multiDay ? ' multi' : ''}`}>
            <div className="cal-field-date">
              <label className="field-label" htmlFor="cal-edit-date">
                {multiDay ? 'Beginn am' : 'Datum'}
              </label>
              <input id="cal-edit-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <label className="field-label" htmlFor="cal-edit-start">
                Von
              </label>
              <input id="cal-edit-start" className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            {multiDay && (
              <div className="cal-field-date">
                <label className="field-label" htmlFor="cal-edit-enddate">
                  Ende am
                </label>
                <input
                  id="cal-edit-enddate"
                  className="input"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            )}
            <div>
              <label className="field-label" htmlFor="cal-edit-end">
                Bis
              </label>
              {running ? (
                <div className="input cal-running-end">läuft</div>
              ) : (
                <input id="cal-edit-end" className="input" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
              )}
            </div>
          </div>
          <PauseField id="cal-edit-pause" value={pauseMin} onChange={setPauseMin} />
          <div className="cal-edit-meta">
            {!running && (
              <label className="cal-check">
                <input
                  type="checkbox"
                  checked={multiDay}
                  onChange={(e) => {
                    setMultiDay(e.target.checked);
                    if (!e.target.checked) setEndDate(date);
                  }}
                />
                Endet an einem anderen Tag
              </label>
            )}
            <span className="cal-duration">
              {pauseMin > 0 ? 'Netto' : 'Dauer'}{' '}
              <strong className="tabular">{durationMs > 0 ? formatHours(durationMs, settings.hourFormat) : '–'}</strong>
            </span>
          </div>
          {error && <div className="cal-error">{error}</div>}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-danger cal-delete" onClick={remove}>
            <Icon name="trash" size={14} /> Löschen
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="btn btn-primary">
            Speichern
          </button>
        </div>
      </form>
    </Dialog>
  );
}
