// Reine Rechenfunktionen für Zeitauswertungen (ohne React) – gut testbar.
import type { DateKey, Goal, ID, Task, TimeEntry } from './types';
import { addDaysKey, fromKey } from './date';

export const entryEndMs = (e: TimeEntry, nowMs: number) => (e.end ? new Date(e.end).getTime() : nowMs);
/** Zeitspanne Beginn→Ende ohne Pausenabzug */
export const entrySpanMs = (e: TimeEntry, nowMs = Date.now()) =>
  Math.max(0, entryEndMs(e, nowMs) - new Date(e.start).getTime());

/** Netto-Arbeitszeit: Spanne minus eingetragene Pause */
export const entryDurationMs = (e: TimeEntry, nowMs = Date.now()) =>
  Math.max(0, entrySpanMs(e, nowMs) - (e.pauseMin ?? 0) * 60_000);

/** Netto-Anteil (ms) eines Eintrags, der in [fromMs, toMs) liegt.
 *  Die Pause wird anteilig verteilt (wir wissen nicht, wann genau sie war). */
export function overlapMs(e: TimeEntry, fromMs: number, toMs: number, nowMs = Date.now()): number {
  const s = new Date(e.start).getTime();
  const end = entryEndMs(e, nowMs);
  const raw = Math.max(0, Math.min(end, toMs) - Math.max(s, fromMs));
  if (!e.pauseMin || raw === 0) return raw;
  const span = end - s;
  return span > 0 ? raw * (entryDurationMs(e, nowMs) / span) : 0;
}

export const dayStartMs = (k: DateKey) => fromKey(k).getTime();
export const dayEndMs = (k: DateKey) => fromKey(addDaysKey(k, 1)).getTime();

export interface SumOptions {
  /** nur Einträge mit Ziel (= "Ziel-Stunden") */
  goalOnly?: boolean;
  /** nur Einträge ohne Ziel (= "Sonstiges") */
  otherOnly?: boolean;
  goalId?: ID;
  taskId?: ID;
  nowMs?: number;
}

const live = (entries: TimeEntry[]) => entries.filter((e) => !e.deleted);

/** Summe (ms) aller Einträge im Zeitraum [fromKey, toKeyExclusive) */
export function sumRange(entries: TimeEntry[], from: DateKey, toExclusive: DateKey, o: SumOptions = {}): number {
  const fromMs = dayStartMs(from);
  const toMs = dayStartMs(toExclusive);
  const nowMs = o.nowMs ?? Date.now();
  let sum = 0;
  for (const e of live(entries)) {
    if (o.goalOnly && !e.goalId) continue;
    if (o.otherOnly && e.goalId) continue;
    if (o.goalId && e.goalId !== o.goalId) continue;
    if (o.taskId && e.taskId !== o.taskId) continue;
    sum += overlapMs(e, fromMs, toMs, nowMs);
  }
  return sum;
}

export const sumDay = (entries: TimeEntry[], day: DateKey, o: SumOptions = {}) =>
  sumRange(entries, day, addDaysKey(day, 1), o);

export const sumWeek = (entries: TimeEntry[], weekStartKey: DateKey, o: SumOptions = {}) =>
  sumRange(entries, weekStartKey, addDaysKey(weekStartKey, 7), o);

/** Gesamtzeit (ms) – alle Zeiten */
export function sumAll(entries: TimeEntry[], o: SumOptions = {}): number {
  const nowMs = o.nowMs ?? Date.now();
  return live(entries)
    .filter((e) => (!o.goalId || e.goalId === o.goalId) && (!o.taskId || e.taskId === o.taskId))
    .filter((e) => (!o.goalOnly || e.goalId) && (!o.otherOnly || !e.goalId))
    .reduce((acc, e) => acc + entryDurationMs(e, nowMs), 0);
}

/** Stunden je Ziel im Zeitraum, absteigend sortiert */
export function byGoal(entries: TimeEntry[], goals: Goal[], from: DateKey, toExclusive: DateKey, nowMs = Date.now()) {
  return goals
    .map((g) => ({ goal: g, ms: sumRange(entries, from, toExclusive, { goalId: g.id, nowMs }) }))
    .filter((x) => x.ms > 0)
    .sort((a, b) => b.ms - a.ms);
}

/** Tagesweise Summen für eine Sparkline (letzte n Tage bis inkl. `endDay`) */
export function dailySeries(entries: TimeEntry[], endDay: DateKey, n: number, o: SumOptions = {}): number[] {
  return Array.from({ length: n }, (_, i) => sumDay(entries, addDaysKey(endDay, i - n + 1), o));
}

export const runningEntry = (entries: TimeEntry[]) => entries.find((e) => e.end === null && !e.deleted) ?? null;

export const taskTotalMs = (entries: TimeEntry[], task: Task, nowMs = Date.now()) =>
  sumAll(entries, { taskId: task.id, nowMs });

// ---- Erweiterungen für den Wochenrückblick (Runde 2) ----

/** ms je Ziel im Zeitraum als Map goalId → ms (nur Einträge mit Ziel) */
export function goalSplit(entries: TimeEntry[], from: DateKey, toExclusive: DateKey, nowMs = Date.now()): Map<ID, number> {
  const fromMs = dayStartMs(from);
  const toMs = dayStartMs(toExclusive);
  const out = new Map<ID, number>();
  for (const e of live(entries)) {
    if (!e.goalId) continue;
    const ms = overlapMs(e, fromMs, toMs, nowMs);
    if (ms > 0) out.set(e.goalId, (out.get(e.goalId) ?? 0) + ms);
  }
  return out;
}

/** Erfasste Zeit je Aufgabe im Zeitraum, absteigend (Einträge ohne Aufgabe zählen nicht) */
export function byTask(entries: TimeEntry[], from: DateKey, toExclusive: DateKey, nowMs = Date.now()) {
  const fromMs = dayStartMs(from);
  const toMs = dayStartMs(toExclusive);
  const sums = new Map<ID, number>();
  for (const e of live(entries)) {
    if (!e.taskId) continue;
    const ms = overlapMs(e, fromMs, toMs, nowMs);
    if (ms > 0) sums.set(e.taskId, (sums.get(e.taskId) ?? 0) + ms);
  }
  return [...sums].map(([taskId, ms]) => ({ taskId, ms })).sort((a, b) => b.ms - a.ms);
}

/** Längste einzelne Session (ms) im Zeitraum – nur der Teil, der im Zeitraum liegt */
export function longestSessionMs(entries: TimeEntry[], from: DateKey, toExclusive: DateKey, nowMs = Date.now()): number {
  const fromMs = dayStartMs(from);
  const toMs = dayStartMs(toExclusive);
  return live(entries).reduce((max, e) => Math.max(max, overlapMs(e, fromMs, toMs, nowMs)), 0);
}

/**
 * Streak: Tage in Folge mit Ziel-Zeit, rückwärts ab heute.
 * Ist heute noch leer, zählt die Serie ab gestern – sonst wäre sie morgens immer 0.
 */
export function goalStreak(entries: TimeEntry[], today: DateKey, nowMs = Date.now(), maxDays = 366): number {
  let day = sumDay(entries, today, { goalOnly: true, nowMs }) > 0 ? today : addDaysKey(today, -1);
  let n = 0;
  while (n < maxDays && sumDay(entries, day, { goalOnly: true, nowMs }) > 0) {
    n++;
    day = addDaysKey(day, -1);
  }
  return n;
}
