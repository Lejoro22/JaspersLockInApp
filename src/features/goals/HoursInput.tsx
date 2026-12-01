// Stunden-Eingabe mit − / + (0,5er-Schritte, 0,5–80 h). Gemeinsam für Ziel-Editor und Ordner-Dialog.
import { useEffect, useState } from 'react';
import { Icon } from '../../components/Icon';

export const MIN_H = 0.5;
export const MAX_H = 80;
/** Auf 0,5 runden und begrenzen – krumme Werte wie 3,27 h wären als Ziel nur Rauschen */
export const clampHours = (h: number) => Math.min(MAX_H, Math.max(MIN_H, Math.round(h * 2) / 2));
const label = (h: number) => String(h).replace('.', ',');

export function HoursInput({ value, onChange, disabled }: { value: number; onChange: (h: number) => void; disabled?: boolean }) {
  // eigener Text-Zustand, damit man frei tippen kann (auch "2," oder leer) – gespeichert wird beim Verlassen
  const [text, setText] = useState(label(value));
  useEffect(() => setText(label(value)), [value]);

  const commit = () => {
    const n = parseFloat(text.replace(',', '.'));
    if (Number.isFinite(n) && n > 0) {
      const h = clampHours(n);
      setText(label(h));
      if (h !== value) onChange(h);
    } else setText(label(value));
  };
  const step = (d: number) => onChange(clampHours(value + d));

  return (
    <div className={`hours-input${disabled ? ' is-disabled' : ''}`}>
      <button type="button" className="icon-btn" disabled={disabled || value <= MIN_H} onClick={() => step(-0.5)} aria-label="0,5 Stunden weniger">
        <Icon name="minus" size={13} />
      </button>
      <input
        inputMode="decimal"
        value={text}
        disabled={disabled}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            step(0.5);
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            step(-0.5);
          }
        }}
        aria-label="Stunden pro Woche"
      />
      <button type="button" className="icon-btn" disabled={disabled || value >= MAX_H} onClick={() => step(0.5)} aria-label="0,5 Stunden mehr">
        <Icon name="plus" size={13} />
      </button>
    </div>
  );
}
