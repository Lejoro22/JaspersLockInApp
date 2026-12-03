// Eingabe "Pause in Minuten" für Zeiteinträge – falls man vergessen hat, den Timer anzuhalten.
const QUICK = [0, 5, 10, 15];

export function PauseField({ id, value, onChange }: { id: string; value: number; onChange: (min: number) => void }) {
  return (
    <div>
      <label className="field-label" htmlFor={id}>
        Pause
      </label>
      <div className="cal-pause">
        <div className="cal-pause-input">
          <input
            id={id}
            className="input tabular"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={value === 0 ? '' : value}
            placeholder="0"
            onChange={(e) => {
              const n = Math.round(Number(e.target.value));
              onChange(Number.isFinite(n) && n > 0 ? Math.min(n, 24 * 60) : 0);
            }}
          />
          <span>Min.</span>
        </div>
        <div className="segmented segmented-sm" role="group" aria-label="Schnellauswahl Pause">
          {QUICK.map((m) => (
            <button key={m} type="button" className={value === m ? 'active' : ''} onClick={() => onChange(m)}>
              {m === 0 ? 'Keine' : `${m}`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
