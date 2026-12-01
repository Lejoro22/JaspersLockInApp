// Dialog "Wiederholen" (Spec 4.5, Punkt 3)
import { useEffect, useMemo, useState } from 'react';
import type { Recurrence, RecurrencePin, RecurrenceUnit, Task } from '../../lib/types';
import { useStore, browserTimezone } from '../../store/store';
import { useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Dialog, Segmented } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { unitLabel } from './taskUtils';

/** Liste aller Zeitzonen – Intl.supportedValuesOf gibt es erst in neueren Browsern */
function timezoneList(current: string): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const list = intl.supportedValuesOf?.('timeZone') ?? ['Europe/Berlin', 'Europe/Vienna', 'Europe/Zurich', 'Europe/London', 'America/New_York', 'UTC'];
  return list.includes(current) ? list : [current, ...list];
}

export function RecurrenceDialog({
  task,
  recurrence,
  open,
  onClose,
}: {
  task: Task;
  recurrence: Recurrence | null;
  open: boolean;
  onClose: () => void;
}) {
  const settings = useSettings();
  const defaultTz = settings.timezone === 'auto' ? browserTimezone() : settings.timezone;

  const [interval, setIntervalN] = useState(1);
  const [unit, setUnit] = useState<RecurrenceUnit>('week');
  const [pin, setPin] = useState<RecurrencePin>('none');
  const [start, setStart] = useState(task.date);
  const [endMode, setEndMode] = useState<'never' | 'date'>('never');
  const [end, setEnd] = useState(task.date);
  const [tz, setTz] = useState(defaultTz);

  // Beim Öffnen mit den aktuellen Werten (oder Standardwerten) füllen
  useEffect(() => {
    if (!open) return;
    setIntervalN(recurrence?.interval ?? 1);
    setUnit(recurrence?.unit ?? 'week');
    setPin(recurrence?.pin ?? 'none');
    setStart(recurrence?.start ?? task.date);
    setEndMode(recurrence?.end ? 'date' : 'never');
    setEnd(recurrence?.end ?? task.date);
    setTz(recurrence?.timezone ?? defaultTz);
  }, [open]);

  const zones = useMemo(() => (open ? timezoneList(tz) : []), [open, tz]);

  const save = () => {
    useStore.getState().setRecurrence(task.id, {
      interval: Math.max(1, interval),
      unit,
      pin,
      start,
      end: endMode === 'date' ? (end < start ? start : end) : null,
      timezone: tz,
    });
    useUI.getState().showToast(recurrence ? 'Wiederholung aktualisiert' : 'Wiederholung gespeichert');
    onClose();
  };

  const remove = () => {
    useStore.getState().setRecurrence(task.id, null);
    useUI.getState().showToast('Wiederholung beendet', { undo: true });
    onClose();
  };

  const units: RecurrenceUnit[] = ['day', 'week', 'month', 'year'];

  return (
    <Dialog open={open} onClose={onClose} width={400} labelledBy="rec-title" className="rec-dialog">
      <div className="dialog-head">
        <h2 className="dialog-title" id="rec-title">
          Wiederholen
        </h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Schließen">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="dialog-body" onKeyDown={(e) => e.stopPropagation()}>
        <div>
          <span className="field-label">Intervall</span>
          <div className="rec-interval">
            <span className="rec-every">Alle</span>
            <div className="rec-stepper">
              <button type="button" onClick={() => setIntervalN((n) => Math.max(1, n - 1))} aria-label="Weniger">
                <Icon name="minus" size={14} />
              </button>
              <input
                className="tabular"
                inputMode="numeric"
                value={interval}
                onChange={(e) => {
                  const n = parseInt(e.target.value.replace(/\D/g, ''), 10);
                  setIntervalN(Number.isFinite(n) ? Math.min(99, n) : 1);
                }}
                aria-label="Intervall"
              />
              <button type="button" onClick={() => setIntervalN((n) => Math.min(99, n + 1))} aria-label="Mehr">
                <Icon name="plus" size={14} />
              </button>
            </div>
            <Segmented
              value={unit}
              onChange={setUnit}
              options={units.map((u) => ({ value: u, label: unitLabel(u, interval) }))}
            />
          </div>
        </div>

        <div>
          <span className="field-label">Anheften</span>
          <Segmented
            value={pin}
            onChange={setPin}
            options={[
              { value: 'none', label: 'Nicht angeheftet' },
              { value: 'top', label: 'Oben' },
              { value: 'bottom', label: 'Unten' },
            ]}
          />
        </div>

        <div className="rec-two">
          <label>
            <span className="field-label">Beginn</span>
            <input type="date" className="input rec-date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          </label>
          <div>
            <span className="field-label">Ende</span>
            <Segmented
              value={endMode}
              onChange={setEndMode}
              options={[
                { value: 'never', label: 'Nie' },
                { value: 'date', label: 'An einem Datum' },
              ]}
            />
          </div>
        </div>
        {endMode === 'date' && (
          <label>
            <span className="field-label">Endet am</span>
            <input type="date" className="input rec-date" value={end} min={start} onChange={(e) => e.target.value && setEnd(e.target.value)} />
          </label>
        )}

        <label>
          <span className="field-label">Zeitzone</span>
          <select className="input rec-select" value={tz} onChange={(e) => setTz(e.target.value)}>
            {zones.map((z) => (
              <option key={z} value={z}>
                {z.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="dialog-foot">
        {recurrence && (
          <button type="button" className="btn btn-danger rec-remove" onClick={remove}>
            Wiederholung entfernen
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          Abbrechen
        </button>
        <button type="button" className="btn btn-primary" onClick={save}>
          Speichern
        </button>
      </div>
    </Dialog>
  );
}
