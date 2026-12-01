// Zahlen-/Zeitformatierung (deutsch: Komma als Dezimaltrennzeichen).
import type { Settings } from './types';

const HOUR = 3_600_000;
const MIN = 60_000;

/** Dauer in ms → "1,8h" bzw. "1h 48m"; kleine Werte "<1m" */
export function formatHours(ms: number, mode: Settings['hourFormat'] = 'decimal'): string {
  if (ms <= 0) return '0h';
  if (ms < MIN) return '<1m';
  if (mode === 'hm') {
    const h = Math.floor(ms / HOUR);
    const m = Math.round((ms % HOUR) / MIN);
    if (h === 0) return `${m}m`;
    return m ? `${h}h ${m}m` : `${h}h`;
  }
  const h = ms / HOUR;
  if (h < 0.1) return `${Math.round(ms / MIN)}m`;
  return `${trimNum(h)}h`;
}

/** Nur die Zahl (ohne "h"), z. B. für "1,8 h heute" */
export const hoursNumber = (ms: number) => trimNum(ms / HOUR);

function trimNum(n: number): string {
  const r = Math.round(n * 10) / 10;
  return r.toLocaleString('de-DE', { maximumFractionDigits: 1 });
}

/** Dauer in ms → "0:00", "12:34", "1:02:03" (Timer-Anzeige) */
export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, '0');
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${ss}`;
  return `${m}:${ss}`;
}

/** Kurze Dauer für Karten: "0:01" = Stunden:Minuten */
export function formatHM(ms: number): string {
  const totalMin = Math.floor(ms / MIN);
  return `${Math.floor(totalMin / 60)}:${String(totalMin % 60).padStart(2, '0')}`;
}

/** Uhrzeit nach Einstellung, z. B. "14:05" oder "2:05 PM" */
export function formatClock(d: Date, mode: Settings['clockFormat'] = '24', withSeconds = false): string {
  return d.toLocaleTimeString(mode === '12' ? 'en-US' : 'de-DE', {
    hour: mode === '12' ? 'numeric' : '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
    hour12: mode === '12',
  });
}

/** Stundenlabel für Zeitachsen: "4:00" bzw. "4 AM" */
export function formatHourLabel(h: number, mode: Settings['clockFormat'] = '24'): string {
  if (mode === '12') {
    const hh = h % 12 === 0 ? 12 : h % 12;
    return `${hh} ${h < 12 ? 'AM' : 'PM'}`;
  }
  return `${h}:00`;
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
export const twoDigits = (n: number) => String(n).padStart(2, '0');
