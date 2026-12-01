// Tooltip für Diagramm-Säulen: Hover (Maus), Fokus (Tastatur) und Tippen (Touch).
// Bewusst ohne Portal: der Tipp hängt an der Säule, damit er beim Scrollen mitwandert.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

export type TipAlign = 'center' | 'start' | 'end';

/** Ausrichtung je Position, damit Tipps an den Rändern nicht aus der Karte ragen */
export const alignFor = (i: number, n: number): TipAlign =>
  i === 0 ? 'start' : i === n - 1 ? 'end' : n > 4 && i === 1 ? 'start' : n > 4 && i === n - 2 ? 'end' : 'center';

export function ChartTip({
  content,
  align = 'center',
  className = '',
  label,
  style,
  children,
}: {
  content: ReactNode;
  align?: TipAlign;
  className?: string;
  /** Screenreader-Text der Säule */
  label: string;
  /** z. B. CSS-Variablen, mit denen der Tipp sich an der Balkenhöhe ausrichtet */
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Zeigertyp vom letzten pointerdown merken – click-Events tragen ihn nicht in jedem Browser
  const lastPointer = useRef('');

  // Touch: Tippen außerhalb schließt den Tipp wieder
  useEffect(() => {
    if (!open) return;
    const h = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', h);
    return () => document.removeEventListener('pointerdown', h);
  }, [open]);

  return (
    <div
      ref={ref}
      className={`rv-tip-anchor ${className}${open ? ' tip-open' : ''}`}
      tabIndex={0}
      role="button"
      aria-label={label}
      aria-expanded={open}
      style={style}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setOpen(false)}
      onPointerDown={(e) => (lastPointer.current = e.pointerType)}
      onClick={() => {
        // Maus öffnet schon per Hover; Klick nur für Touch/Stift/Tastatur umschalten
        if (lastPointer.current !== 'mouse') setOpen((o) => !o);
        lastPointer.current = '';
      }}
      onFocus={(e) => e.currentTarget.matches(':focus-visible') && setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
    >
      {children}
      {open && (
        <div className={`rv-tip rv-tip-${align}`} role="tooltip">
          {content}
        </div>
      )}
    </div>
  );
}

/** Zeile im Tooltip: Label links, Wert rechts */
export function TipRow({ label, value, dot, strong }: { label: ReactNode; value: ReactNode; dot?: string; strong?: boolean }) {
  return (
    <div className={`rv-tip-row${strong ? ' strong' : ''}`}>
      <span className="rv-tip-label">
        {dot && <i className="rv-tip-dot" style={{ background: dot }} />}
        {label}
      </span>
      <span className="rv-tip-val tabular">{value}</span>
    </div>
  );
}
