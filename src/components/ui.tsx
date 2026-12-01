// Wiederverwendbare UI-Bausteine. Seiten sollen diese nutzen statt eigene Varianten zu bauen.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import type { Goal, GoalIcon } from '../lib/types';
import { OTHER_COLOR } from '../store/store';
import './ui.css';

/** Logo: minimalistischer Berg (= Quest/Ziel) mit goldenem Gipfelpunkt */
export function Logo({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M5 31 L17 13 L24 23 L28 18 L35 31" fill="none" stroke="var(--ink)" strokeOpacity=".7" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx="17" cy="6.5" r="3" fill="var(--accent)" />
    </svg>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="kbd">{children}</kbd>;
}

export function GoalDot({ color, size = 7 }: { color?: string | null; size?: number }) {
  return <span className="goal-dot" style={{ background: color ?? OTHER_COLOR, width: size, height: size }} />;
}

/** Ziel-Symbol (Linien-Icon in Ziel-Farbe oder Emoji) */
export function GoalIconView({ icon, color, size = 18 }: { icon: GoalIcon; color: string; size?: number }) {
  if (icon.kind === 'emoji') return <span style={{ fontSize: size, lineHeight: 1 }}>{icon.value}</span>;
  return <Icon name={icon.value as IconName} size={size} style={{ color }} />;
}

/** Pill-Chip, z. B. Ziel-Zuordnung auf Aufgabenkarten */
export function Chip({
  children,
  onClick,
  bordered,
  title,
  style,
}: {
  children: ReactNode;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  bordered?: boolean;
  title?: string;
  style?: CSSProperties;
}) {
  return (
    <button type="button" className={`chip${bordered ? ' chip-bordered' : ''}`} onClick={onClick} title={title} style={style}>
      {children}
    </button>
  );
}

export function GoalChip({ goal, onClick, bordered }: { goal: Goal | null; onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void; bordered?: boolean }) {
  return (
    <Chip onClick={onClick} bordered={bordered} title={goal ? 'Ziel ändern' : 'Ziel hinzufügen'}>
      <GoalDot color={goal?.color} />
      <span>{goal ? goal.title : 'Ziel hinzufügen'}</span>
    </Chip>
  );
}

/** Segment-Control: aktive Option hervorgehoben */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { value: T; label: ReactNode; title?: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: 'sm' | 'md';
}) {
  return (
    <div className={`segmented segmented-${size}`} role="radiogroup">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          title={o.title}
          className={o.value === value ? 'active' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} className={`toggle${checked ? ' on' : ''}`} onClick={() => onChange(!checked)}>
      <span />
    </button>
  );
}

/** Dünner Fortschrittsbalken (Gold) */
export function ProgressBar({ value, width = 90 }: { value: number; width?: number }) {
  const pct = Math.max(0, Math.min(1, value));
  return (
    <div className="progress" style={{ width }}>
      <div style={{ width: `${pct * 100}%` }} />
    </div>
  );
}

/**
 * Esc-Stapel: Bei verschachtelten Overlays (z. B. Dialog über Popover) schließt Esc
 * nur das oberste. Jedes offene Overlay meldet sich hier an.
 */
const escStack: { current: () => void }[] = [];
function useEscape(open: boolean, onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!open) return;
    const entry = { current: () => ref.current() };
    escStack.push(entry);
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || escStack[escStack.length - 1] !== entry) return;
      e.stopPropagation();
      entry.current();
    };
    window.addEventListener('keydown', h, true);
    return () => {
      window.removeEventListener('keydown', h, true);
      const i = escStack.indexOf(entry);
      if (i >= 0) escStack.splice(i, 1);
    };
  }, [open]);
}

/** Modaler Dialog mit Abdunklung; Esc und Klick auf Hintergrund schließen */
export function Dialog({
  open,
  onClose,
  children,
  width = 440,
  className = '',
  labelledBy,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  className?: string;
  labelledBy?: string;
}) {
  useEscape(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="scrim" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog ${className}`} style={{ width }} role="dialog" aria-modal="true" aria-labelledby={labelledBy}>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Schwebendes Panel neben einem Anker-Element (Popover / Dropdown).
 * Positioniert sich automatisch rechts/unten und bleibt im Fenster.
 */
export function Floating({
  anchor,
  open,
  onClose,
  children,
  placement = 'bottom-start',
  width,
  className = '',
}: {
  anchor: HTMLElement | null;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  placement?: 'bottom-start' | 'bottom-end' | 'right-start';
  width?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchor) return;
    const place = () => {
      // bei Oberflächengröße ≠ 100 % ist body gezoomt → Koordinaten umrechnen
      const z = parseFloat(document.body.style.zoom || '1') || 1;
      const r = anchor.getBoundingClientRect();
      const a = { top: r.top / z, bottom: r.bottom / z, left: r.left / z, right: r.right / z };
      const vw = window.innerWidth / z;
      const vh = window.innerHeight / z;
      const el = ref.current;
      const w = el?.offsetWidth ?? width ?? 240;
      const h = el?.offsetHeight ?? 200;
      let top: number;
      let left: number;
      if (placement === 'right-start') {
        top = a.top;
        left = a.right + 8;
        if (left + w > vw - 8) left = a.left - w - 8;
      } else {
        top = a.bottom + 6;
        left = placement === 'bottom-end' ? a.right - w : a.left;
      }
      if (left < 8) left = 8;
      if (left + w > vw - 8) left = vw - 8 - w;
      if (top + h > vh - 8) top = Math.max(8, vh - 8 - h);
      setPos({ top, left });
    };
    place();
    const ro = new ResizeObserver(place);
    if (ref.current) ro.observe(ref.current);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, anchor, placement, width]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (ref.current?.contains(t) || anchor?.contains(t)) return;
      // Klicks in Overlays, die NACH diesem Panel geöffnet wurden (z. B. ein Dialog aus dem
      // Popover heraus), nicht als "außen" werten. Portale hängen in Öffnungsreihenfolge am body.
      let top: Node | null = t;
      while (top && top.parentNode && top.parentNode !== document.body) top = top.parentNode;
      if (top && ref.current && ref.current.compareDocumentPosition(top) & Node.DOCUMENT_POSITION_FOLLOWING) return;
      onClose();
    };
    const id = setTimeout(() => document.addEventListener('pointerdown', onDown), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [open, anchor, onClose]);

  useEscape(open, onClose);

  if (!open) return null;
  return createPortal(
    <div
      ref={ref}
      className={`floating ${className}`}
      style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width, visibility: pos ? 'visible' : 'hidden' }}
    >
      {children}
    </div>,
    document.body,
  );
}

/** Menü-Eintrag in Dropdowns */
export function MenuItem({
  children,
  onClick,
  active,
  right,
  danger,
}: {
  children: ReactNode;
  onClick: () => void;
  active?: boolean;
  right?: ReactNode;
  danger?: boolean;
}) {
  return (
    <button type="button" className={`menu-item${danger ? ' danger' : ''}`} onClick={onClick}>
      <span className="menu-item-label">{children}</span>
      {right}
      {active && <Icon name="check" size={14} />}
    </button>
  );
}

/** Dropdown zur Auswahl eines Ziels (inkl. "Kein Ziel") */
export function GoalMenu({
  goals,
  value,
  onSelect,
  allowNone = true,
  noneLabel = 'Kein Ziel',
}: {
  goals: Goal[];
  value: string | null;
  onSelect: (goalId: string | null) => void;
  allowNone?: boolean;
  noneLabel?: string;
}) {
  return (
    <div className="menu">
      {allowNone && (
        <MenuItem onClick={() => onSelect(null)} active={value === null}>
          <GoalDot color={null} /> {noneLabel}
        </MenuItem>
      )}
      {goals.map((g) => (
        <MenuItem key={g.id} onClick={() => onSelect(g.id)} active={value === g.id}>
          <GoalDot color={g.color} /> {g.title}
        </MenuItem>
      ))}
    </div>
  );
}

/** Statuszeile "Gespeichert" für Autosave-Formulare */
export function SavedIndicator() {
  return (
    <div className="saved-indicator">
      <Icon name="check" size={12} /> Gespeichert
    </div>
  );
}

/** Leerer Zustand */
export function Empty({ icon, title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <Icon name={icon} size={26} />}
      <div className="empty-title">{title}</div>
      {children && <div className="empty-sub">{children}</div>}
    </div>
  );
}
