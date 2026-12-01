// Kleine Helfer für den Kalender: Uhrzeit-Strings für <input type="time"> und Layout der Zeitblöcke.
import type { DateKey, TimeEntry } from '../../lib/types';
import { keyMinutesToDate, toKey } from '../../lib/date';
import { dayEndMs, dayStartMs, entryEndMs } from '../../lib/stats';
import { twoDigits } from '../../lib/format';

export const MIN = 60_000;

/** Date → "09:05" (Format von <input type="time">) */
export const hhmm = (d: Date) => `${twoDigits(d.getHours())}:${twoDigits(d.getMinutes())}`;
/** Minuten seit Mitternacht → "09:05" */
export const minToHHMM = (m: number) => `${twoDigits(Math.floor(m / 60) % 24)}:${twoDigits(Math.floor(m % 60))}`;

/** DateKey + "09:05" → Date (lokale Zeit). Leerer/ungültiger Wert → null */
export function combine(day: DateKey, time: string): Date | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  if (!day || !m) return null;
  const d = keyMinutesToDate(day, Number(m[1]) * 60 + Number(m[2]));
  return isNaN(d.getTime()) ? null : d;
}

export const dateKeyOf = (d: Date) => toKey(d);

/** Ein Stück eines Eintrags innerhalb eines Tages (Einträge über Mitternacht ergeben 2+ Stücke) */
export interface Segment {
  entry: TimeEntry;
  startMin: number;
  endMin: number;
  /** Spalte innerhalb einer Gruppe überlappender Blöcke */
  col: number;
  cols: number;
  /** beginnt am Vortag / endet am Folgetag */
  contBefore: boolean;
  contAfter: boolean;
}

/**
 * Schneidet alle Einträge auf den Tag zu und verteilt überlappende Blöcke nebeneinander.
 * Vorgehen: nach Beginn sortieren, zusammenhängende Überlappungs-Gruppen bilden und
 * darin jedem Block die erste freie Spalte geben. Alle Blöcke einer Gruppe teilen sich
 * dann die Breite durch die Anzahl der Spalten dieser Gruppe.
 */
export function layoutDay(entries: TimeEntry[], day: DateKey, nowMs: number, minVisualMin = 12): Segment[] {
  const ds = dayStartMs(day);
  const de = dayEndMs(day);
  const segs: Segment[] = [];
  for (const e of entries) {
    const s = new Date(e.start).getTime();
    const en = entryEndMs(e, nowMs);
    const a = Math.max(s, ds);
    const b = Math.min(en, de);
    if (b <= a) continue;
    segs.push({
      entry: e,
      startMin: (a - ds) / MIN,
      endMin: (b - ds) / MIN,
      col: 0,
      cols: 1,
      contBefore: s < ds,
      contAfter: en > de,
    });
  }
  segs.sort((x, y) => x.startMin - y.startMin || y.endMin - x.endMin);

  let group: Segment[] = [];
  let colsEnd: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    for (const g of group) g.cols = colsEnd.length;
    group = [];
    colsEnd = [];
    groupEnd = -1;
  };
  for (const s of segs) {
    // sichtbares Ende: sehr kurze Blöcke werden höher gezeichnet und sollen sich nicht verdecken
    const visEnd = Math.max(s.endMin, s.startMin + minVisualMin);
    if (group.length && s.startMin >= groupEnd) flush();
    let c = colsEnd.findIndex((end) => end <= s.startMin);
    if (c === -1) {
      c = colsEnd.length;
      colsEnd.push(visEnd);
    } else colsEnd[c] = visEnd;
    s.col = c;
    group.push(s);
    groupEnd = Math.max(groupEnd, visEnd);
  }
  flush();
  return segs;
}
