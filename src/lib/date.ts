// Datums-Helfer. Wir rechnen Tage als lokale "DateKeys" (YYYY-MM-DD),
// damit "heute" immer der Kalendertag des Nutzers ist.
import {
  addDays,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  format,
  parseISO,
  startOfWeek,
} from 'date-fns';
import { de } from 'date-fns/locale';
import type { DateKey, ISO, RecurrenceUnit } from './types';

export const toKey = (d: Date): DateKey => format(d, 'yyyy-MM-dd');
export const fromKey = (k: DateKey): Date => parseISO(k);
export const todayKey = (): DateKey => toKey(new Date());
export const addDaysKey = (k: DateKey, n: number): DateKey => toKey(addDays(fromKey(k), n));
export const isoToKey = (iso: ISO): DateKey => toKey(new Date(iso));

/** Montag der Woche, in der `d` liegt */
export const weekStart = (d: Date | DateKey): DateKey =>
  toKey(startOfWeek(typeof d === 'string' ? fromKey(d) : d, { weekStartsOn: 1 }));

/** Die 7 Tage (Mo–So) ab Wochenstart */
export const weekDays = (start: DateKey): DateKey[] => Array.from({ length: 7 }, (_, i) => addDaysKey(start, i));

export const fmt = (k: DateKey | Date, pattern: string) =>
  format(typeof k === 'string' ? fromKey(k) : k, pattern, { locale: de });

/** "Dienstag, 1. Dezember" */
export const longDay = (k: DateKey) => fmt(k, 'EEEE, d. MMMM');
/** "1. Dez. 2026" */
export const mediumDate = (k: DateKey) => fmt(k, 'd. MMM yyyy');
/** "30. Nov. – 6. Dez." */
export const weekRangeLabel = (start: DateKey) => `${fmt(start, 'd. MMM')} – ${fmt(addDaysKey(start, 6), 'd. MMM')}`;

export const diffDays = (a: DateKey, b: DateKey) => differenceInCalendarDays(fromKey(a), fromKey(b));

export function addInterval(k: DateKey, n: number, unit: RecurrenceUnit): DateKey {
  const d = fromKey(k);
  switch (unit) {
    case 'day':
      return toKey(addDays(d, n));
    case 'week':
      return toKey(addWeeks(d, n));
    case 'month':
      return toKey(addMonths(d, n));
    case 'year':
      return toKey(addYears(d, n));
  }
}

/** Lokales Date aus DateKey + Minuten seit Mitternacht */
export const keyMinutesToDate = (k: DateKey, minutes: number) => {
  const d = fromKey(k);
  d.setMinutes(minutes);
  return d;
};
export const minutesOfDay = (d: Date) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;

export const browserTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
