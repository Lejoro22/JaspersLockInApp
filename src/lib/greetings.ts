// Persönliche Begrüßungen (Start) und motivierende Sprüche (Fokus ohne Aufgabe).
// Reine Funktionen: Auswahl ist deterministisch aus Datum/Tageszeit gehasht,
// damit der Spruch nicht bei jedem Render springt, aber jeden Tag wechselt.

export type DayPeriod = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';

/** Tageszeit aus der Stunde: Morgen 5–11, Mittag 11–14, Nachmittag 14–18, Abend 18–23, Nacht 23–5 */
export function dayPeriod(hour: number): DayPeriod {
  if (hour >= 5 && hour < 11) return 'morning';
  if (hour >= 11 && hour < 14) return 'noon';
  if (hour >= 14 && hour < 18) return 'afternoon';
  if (hour >= 18 && hour < 23) return 'evening';
  return 'night';
}

/** Einfacher, stabiler String-Hash (FNV-1a) – reicht für die Spruchauswahl */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function pickStable<T>(list: readonly T[], seed: string): T {
  return list[hashString(seed) % list.length];
}

/**
 * Setzt den Namen in eine Vorlage ein. "{n}" ist der Platzhalter.
 * Ohne Namen fällt die Anrede samt Komma weg: "Guten Morgen, {n}" → "Guten Morgen".
 */
export function fillName(template: string, name: string): string {
  const n = name.trim();
  if (n) return template.replace(/\{n\}/g, n);
  return template
    .replace(/,\s*\{n\}/g, '')
    .replace(/\s*\{n\}/g, '')
    .trim();
}

// ---------- Begrüßungen ----------

const BY_PERIOD: Record<DayPeriod, string[]> = {
  morning: [
    'Guten Morgen, {n}',
    'Frisch in den Tag, {n}',
    'Schön, dass du da bist, {n}',
    'Ein guter Morgen für Fortschritt, {n}',
    'Kaffee bereit, {n}?',
  ],
  noon: [
    'Hallo, {n}',
    'Mittagsfokus, {n}?',
    'Schön, dass du da bist, {n}',
    'Zeit für Fortschritt, {n}',
    'Halbzeit – weiter geht’s, {n}',
  ],
  afternoon: [
    'Guten Nachmittag, {n}',
    'Lass uns tüfteln, {n}',
    'Zeit für Fortschritt, {n}',
    'Noch ein starker Block, {n}?',
    'Weiter so, {n}',
  ],
  evening: [
    'Guten Abend, {n}',
    'Bereit für eine Abendsession, {n}?',
    'Ein ruhiger Abend zum Arbeiten, {n}',
    'Noch eine Runde, {n}?',
    'Schön, dass du da bist, {n}',
  ],
  night: [
    'Nachteule unterwegs, {n}?',
    'Späte Session, {n}?',
    'Noch wach, {n}?',
    'Ruhige Stunden, {n}',
  ],
};

const MONDAY_MORNING = ['Neue Woche, neue Quests, {n}', 'Auf in die neue Woche, {n}', 'Frischer Start in die Woche, {n}'];
const FRIDAY = ['Endspurt der Woche, {n}', 'Fast geschafft diese Woche, {n}', 'Freitag – zieh es durch, {n}'];
const WEEKEND = ['Schönes Wochenende, {n}', 'Wochenend-Quest, {n}?', 'Entspannt dranbleiben, {n}', 'Ein freier Tag für deine Ziele, {n}'];
const ALL_DONE = ['Stark gemacht heute, {n}', 'Alles erledigt, {n}', 'Was für ein Tag, {n}', 'Heute hast du geliefert, {n}'];
const RUNNING = ['Du bist mitten im Flow, {n}', 'Läuft bei dir, {n}', 'Bleib dran, {n}', 'Konzentriert unterwegs, {n}'];

export interface GreetingContext {
  now: Date;
  name: string;
  /** Es gab heute Aufgaben und alle sind erledigt */
  allDone?: boolean;
  /** Ein Timer läuft gerade */
  running?: boolean;
}

/** Welche Spruch-Liste gilt gerade? Situation schlägt Wochentag schlägt Tageszeit. */
export function greetingCategory(ctx: GreetingContext): { key: string; list: string[] } {
  const period = dayPeriod(ctx.now.getHours());
  const wd = ctx.now.getDay(); // 0 = Sonntag
  if (ctx.running) return { key: 'running', list: RUNNING };
  if (ctx.allDone) return { key: 'done', list: ALL_DONE };
  if (wd === 1 && (period === 'morning' || period === 'noon')) return { key: 'monday', list: MONDAY_MORNING };
  if (wd === 5 && (period === 'afternoon' || period === 'evening')) return { key: 'friday', list: FRIDAY };
  if ((wd === 0 || wd === 6) && period !== 'night') return { key: 'weekend', list: WEEKEND };
  return { key: period, list: BY_PERIOD[period] };
}

const dayKeyOf = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

/** Begrüßung für die Startseite – stabil pro Tag + Kategorie */
export function greeting(ctx: GreetingContext): string {
  const { key, list } = greetingCategory(ctx);
  return fillName(pickStable(list, `${dayKeyOf(ctx.now)}|${key}`), ctx.name);
}

// ---------- Fokus: alles erledigt ----------

export const FOCUS_DONE_LINES = [
  'Geschafft für heute.',
  'Alles erledigt. Gönn dir eine Pause.',
  'Heute hast du Fortschritt gemacht.',
  'Ruhe verdient – morgen geht’s weiter.',
  'Liste leer, Kopf frei.',
  'Stark. Der Rest des Tages gehört dir.',
  'Ein Schritt näher an deinen Zielen.',
  'Durchatmen. Gut gemacht.',
  'Feierabend für die To-dos.',
] as const;

const HOUR = 3_600_000;

/**
 * Spruch, wenn im Fokus keine offene Aufgabe mehr übrig ist.
 * `seed` wechselt pro Besuch der Seite → der Spruch rotiert, bleibt aber während des Besuchs gleich.
 * Mit erfasster Ziel-Zeit (ab 15 Min.) gibt es gelegentlich einen Spruch mit Zahl.
 */
export function focusDoneLine(goalMsToday: number, seed: string): string {
  const h = hashString(seed);
  if (goalMsToday >= HOUR / 4 && h % 3 === 0) {
    const hours = Math.round((goalMsToday / HOUR) * 10) / 10;
    const num = hours.toLocaleString('de-DE', { maximumFractionDigits: 1 });
    const unit = hours === 1 ? 'Stunde' : 'Stunden';
    return `${num} ${unit} für deine Ziele. Stark.`;
  }
  return FOCUS_DONE_LINES[h % FOCUS_DONE_LINES.length];
}
