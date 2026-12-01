// Kleine Helfer rund um Aufgaben, die Start und Plan gemeinsam nutzen.
import type { Recurrence, RecurrenceUnit } from '../../lib/types';
import { mediumDate } from '../../lib/date';

/**
 * Nach einem Drag & Drop feuert der Browser beim Loslassen oft noch ein "click"
 * auf der Karte. Damit dadurch nicht versehentlich die Titelbearbeitung startet,
 * merken wir uns den Zeitpunkt des letzten Drag-Endes.
 */
let lastDragEnd = 0;
export const markDragEnd = () => {
  lastDragEnd = Date.now();
};
export const recentlyDragged = () => Date.now() - lastDragEnd < 250;

const UNIT_LABEL: Record<RecurrenceUnit, [string, string]> = {
  day: ['Tag', 'Tage'],
  week: ['Woche', 'Wochen'],
  month: ['Monat', 'Monate'],
  year: ['Jahr', 'Jahre'],
};

export const unitLabel = (unit: RecurrenceUnit, n: number) => UNIT_LABEL[unit][n === 1 ? 0 : 1];

/** "Alle 1 Woche" */
export const intervalLabel = (r: Pick<Recurrence, 'interval' | 'unit'>) => `Alle ${r.interval} ${unitLabel(r.unit, r.interval)}`;

/** "Alle 1 Woche · ab 1. Dez. 2026 · bis …" */
export const recurrenceSummary = (r: Recurrence) =>
  [intervalLabel(r), `ab ${mediumDate(r.start)}`, r.end ? `bis ${mediumDate(r.end)}` : null].filter(Boolean).join(' · ');

/**
 * Zerlegt die Eingabe "Titel #Zielname" in Titel und Suchtext hinter dem #.
 * hash = null, wenn kein # vorkommt.
 */
export function parseHashInput(value: string): { title: string; hash: string | null } {
  const i = value.lastIndexOf('#');
  // "#" nur als Ziel-Markierung werten, wenn davor Leerzeichen oder Textanfang steht (nicht "Issue#12")
  if (i === -1 || (i > 0 && value[i - 1] !== ' ')) return { title: value.trim(), hash: null };
  return { title: value.slice(0, i).trim(), hash: value.slice(i + 1).trim() };
}
