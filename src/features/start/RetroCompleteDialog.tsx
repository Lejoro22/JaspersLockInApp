// Dialog "Als erledigt nachtragen" (aus dem ···-Popover): Aufgabe nachträglich abschließen
// und die Zeit erfassen, in der sie erledigt wurde. Bei erledigten Aufgaben: nur "Zeit nachtragen".
import { useEffect, useState, type FormEvent } from 'react';
import type { DateKey, Task } from '../../lib/types';
import { useStore } from '../../store/store';
import { useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Dialog } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { fromKey, todayKey } from '../../lib/date';
import { formatHours } from '../../lib/format';

const pad = (n: number) => String(n).padStart(2, '0');
const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/** "HH:MM" am Tag `date` → lokales Date (null bei ungültiger Eingabe) */
function at(date: DateKey, time: string): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!date || !m) return null;
  const d = fromKey(date);
  d.setHours(Number(m[1]), Number(m[2]), 0, 0);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Sinnvolle Vorgaben: heute → die letzte Stunde bis jetzt; anderer Tag → 17:00–18:00 */
function defaults(task: Task) {
  const today = todayKey();
  const date = task.date <= today ? task.date : today;
  if (date !== today) return { date, start: '17:00', end: '18:00' };
  const now = new Date();
  // auf 5 Minuten abrunden, damit die Felder "glatte" Werte zeigen
  const endMin = Math.floor((now.getHours() * 60 + now.getMinutes()) / 5) * 5;
  return { date, start: hhmm(Math.max(0, endMin - 60)), end: hhmm(endMin) };
}

export function RetroCompleteDialog({
  task,
  open,
  onClose,
  onDone,
}: {
  task: Task;
  open: boolean;
  onClose: () => void;
  /** nach dem Speichern (z. B. Popover schließen) */
  onDone?: () => void;
}) {
  const settings = useSettings();
  const logOnly = !!task.doneAt; // schon erledigt → nur Zeit nachtragen
  const [date, setDate] = useState<DateKey>(task.date);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Beim Öffnen frische Vorgaben setzen
  useEffect(() => {
    if (!open) return;
    const d = defaults(task);
    setDate(d.date);
    setStart(d.start);
    setEnd(d.end);
    setError(null);
  }, [open]);

  const s = at(date, start);
  const e = at(date, end);
  const durMs = s && e && e > s ? e.getTime() - s.getTime() : 0;

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (!s || !e) return setError('Bitte Datum, Beginn und Ende angeben.');
    if (e <= s) return setError('Das Ende muss nach dem Beginn liegen.');
    if (e.getTime() > Date.now() + 60_000) return setError('Die Zeit darf nicht in der Zukunft liegen.');
    const store = useStore.getState();
    if (logOnly) {
      store.addEntry({ taskId: task.id, goalId: task.goalId, start: s.toISOString(), end: e.toISOString() });
      useUI.getState().showToast('Zeit nachgetragen');
    } else {
      store.completeWithTime(task.id, s.toISOString(), e.toISOString());
      // Aufgabe auf den Tag legen, an dem sie wirklich erledigt wurde (Plan zeigt sie dort);
      // Rückgängig stellt auch das Datum wieder her (Snapshot vor completeWithTime)
      if (date !== task.date) store.moveTask(task.id, date);
      useUI.getState().showToast('Als erledigt nachgetragen', { undo: true });
    }
    onClose();
    onDone?.();
  };

  return (
    <Dialog open={open} onClose={onClose} width={420} labelledBy="retro-title" className="retro-dialog">
      <form onSubmit={submit} onKeyDown={(ev) => ev.stopPropagation()}>
        <div className="dialog-head">
          <h2 className="dialog-title" id="retro-title">
            {logOnly ? 'Zeit nachtragen' : 'Als erledigt nachtragen'}
          </h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="dialog-body">
          <p className="retro-task">{task.title}</p>
          <div className="retro-fields">
            <label className="retro-field-date">
              <span className="field-label">Datum</span>
              <input
                className="input"
                type="date"
                value={date}
                max={todayKey()}
                onChange={(ev) => ev.target.value && setDate(ev.target.value)}
              />
            </label>
            <label>
              <span className="field-label">Beginn</span>
              <input className="input" type="time" value={start} onChange={(ev) => setStart(ev.target.value)} />
            </label>
            <label>
              <span className="field-label">Ende</span>
              <input className="input" type="time" value={end} onChange={(ev) => setEnd(ev.target.value)} />
            </label>
          </div>
          <div className="retro-dur">
            Dauer <span className="tabular">{durMs ? formatHours(durMs, settings.hourFormat) : '–'}</span>
          </div>
          {error && <div className="retro-error">{error}</div>}
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" className="btn btn-primary">
            <Icon name="check" size={14} strokeWidth={2} /> {logOnly ? 'Zeit eintragen' : 'Erledigt eintragen'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
