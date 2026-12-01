// Unit-Tests für den zentralen Store. Ausführen: npx vitest run src/store
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyData, useStore } from './store';
import { addDaysKey } from '../lib/date';

const S = () => useStore.getState();
const task = (id: string) => S().tasks.find((t) => t.id === id)!;
const aliveTasks = () => S().tasks.filter((t) => !t.deleted);

// Feste Uhrzeit, damit todayKey() und Zeitstempel vorhersagbar sind.
// Nur Date wird gefälscht – setTimeout usw. laufen normal.
const START = new Date('2026-12-01T09:00:00');
const TODAY = '2026-12-01';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(START);
  S().load(emptyData());
});
afterEach(() => {
  vi.useRealTimers();
});

/** Zeit vorspulen (z. B. damit Timer-Einträge > 1 s lang sind) */
const advance = (ms: number) => vi.setSystemTime(new Date(Date.now() + ms));

describe('addTask', () => {
  it('fügt unten an (Standard) und oben ein (position: top)', () => {
    const a = S().addTask({ title: 'A' });
    const b = S().addTask({ title: 'B' });
    const c = S().addTask({ title: 'C', position: 'top' });
    const sorted = aliveTasks()
      .filter((t) => t.date === TODAY)
      .sort((x, y) => x.order - y.order)
      .map((t) => t.id);
    expect(sorted).toEqual([c, a, b]);
  });

  it('trennt Ziel-Aufgaben und Sonstiges bei der Reihenfolge', () => {
    const g = S().addGoal({ title: 'Ziel' });
    S().addTask({ title: 'Sonst 1' });
    S().addTask({ title: 'Sonst 2' });
    const first = S().addTask({ title: 'Ziel 1', goalId: g });
    // erste Aufgabe in ihrem Abschnitt beginnt bei 0, unabhängig von "Sonstiges"
    expect(task(first).order).toBe(0);
  });

  it('kürzt den Titel', () => {
    const a = S().addTask({ title: '  Hallo  ' });
    expect(task(a).title).toBe('Hallo');
  });
});

describe('toggleTaskDone + undo', () => {
  it('schließt ab und Rückgängig öffnet wieder', () => {
    const a = S().addTask({ title: 'A' });
    S().toggleTaskDone(a);
    expect(task(a).doneAt).not.toBeNull();
    expect(S().undo()).toBe('Aufgabe abgeschlossen');
    expect(task(a).doneAt).toBeNull();
    expect(S().undo()).toBeNull(); // Stapel leer
  });

  it('wieder öffnen hat eigenes Label', () => {
    const a = S().addTask({ title: 'A' });
    S().toggleTaskDone(a);
    S().toggleTaskDone(a);
    expect(task(a).doneAt).toBeNull();
    expect(S().undo()).toBe('Aufgabe wieder geöffnet');
    expect(task(a).doneAt).not.toBeNull();
  });

  it('stoppt den laufenden Timer der Aufgabe beim Abschließen', () => {
    const a = S().addTask({ title: 'A' });
    S().startTimer(a);
    advance(5000);
    S().toggleTaskDone(a);
    expect(S().timeEntries.filter((e) => e.end === null && !e.deleted)).toHaveLength(0);
  });
});

describe('deleteTask + undo', () => {
  it('markiert als gelöscht und Rückgängig stellt wieder her', () => {
    const a = S().addTask({ title: 'A' });
    const before = task(a).updatedAt;
    advance(1000);
    S().deleteTask(a);
    expect(task(a).deleted).toBe(true);
    expect(S().undo()).toBe('Aufgabe gelöscht');
    expect(task(a).deleted).toBeFalsy();
    expect(task(a).title).toBe('A');
    // wiederhergestellte Datensätze bekommen einen neuen Zeitstempel (Sync)
    expect(task(a).updatedAt > before).toBe(true);
  });

  it('nach dem Snapshot neu angelegte Datensätze werden beim Undo entfernt', () => {
    const a = S().addTask({ title: 'A' });
    S().deleteTask(a);
    const b = S().addTask({ title: 'B' });
    S().undo();
    expect(task(a).deleted).toBeFalsy();
    expect(task(b).deleted).toBe(true);
  });
});

describe('Timer', () => {
  it('startTimer stoppt einen laufenden Timer einer anderen Aufgabe', () => {
    const a = S().addTask({ title: 'A' });
    const b = S().addTask({ title: 'B' });
    S().startTimer(a);
    advance(60_000);
    S().startTimer(b);
    const entries = S().timeEntries.filter((e) => !e.deleted);
    expect(entries).toHaveLength(2);
    const ea = entries.find((e) => e.taskId === a)!;
    const eb = entries.find((e) => e.taskId === b)!;
    expect(ea.end).not.toBeNull();
    expect(new Date(ea.end!).getTime() - new Date(ea.start).getTime()).toBe(60_000);
    expect(eb.end).toBeNull();
  });

  it('toggleTimer pausiert die laufende Aufgabe', () => {
    const a = S().addTask({ title: 'A' });
    S().toggleTimer(a);
    advance(2000);
    S().toggleTimer(a);
    expect(S().timeEntries.filter((e) => e.end === null)).toHaveLength(0);
    expect(S().timeEntries.filter((e) => !e.deleted)).toHaveLength(1);
  });

  it('verwirft Einträge unter einer Sekunde', () => {
    const a = S().addTask({ title: 'A' });
    S().startTimer(a);
    advance(300);
    S().stopTimer();
    expect(S().timeEntries.filter((e) => !e.deleted)).toHaveLength(0);
  });

  it('übernimmt das Ziel der Aufgabe in den Zeiteintrag', () => {
    const g = S().addGoal({ title: 'Ziel' });
    const a = S().addTask({ title: 'A', goalId: g });
    S().startTimer(a);
    expect(S().timeEntries[0].goalId).toBe(g);
  });
});

describe('moveTask', () => {
  it('verschiebt vor eine andere Aufgabe (beforeId)', () => {
    const a = S().addTask({ title: 'A' });
    const b = S().addTask({ title: 'B' });
    const c = S().addTask({ title: 'C' });
    S().moveTask(c, TODAY, b);
    const order = aliveTasks()
      .sort((x, y) => x.order - y.order)
      .map((t) => t.id);
    expect(order).toEqual([a, c, b]);
    S().moveTask(b, TODAY, a);
    expect(
      aliveTasks()
        .sort((x, y) => x.order - y.order)
        .map((t) => t.id),
    ).toEqual([b, a, c]);
  });

  it('ohne beforeId ans Ende eines anderen Tages', () => {
    const tomorrow = addDaysKey(TODAY, 1);
    const x = S().addTask({ title: 'X', date: tomorrow });
    const a = S().addTask({ title: 'A' });
    S().moveTask(a, tomorrow);
    expect(task(a).date).toBe(tomorrow);
    expect(task(a).order).toBeGreaterThan(task(x).order);
  });
});

describe('Wiederholungen', () => {
  const weekly = { interval: 1, unit: 'week' as const, pin: 'none' as const, start: TODAY, end: null, timezone: 'Europe/Berlin' };

  it('erzeugt wöchentliche Instanzen bis zum Stichtag', () => {
    const a = S().addTask({ title: 'Wochenplanung' });
    S().setRecurrence(a, weekly);
    const rid = task(a).recurrenceId!;
    expect(rid).toBeTruthy();
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    const dates = aliveTasks()
      .filter((t) => t.recurrenceId === rid)
      .map((t) => t.date)
      .sort();
    expect(dates).toEqual([TODAY, addDaysKey(TODAY, 7), addDaysKey(TODAY, 14), addDaysKey(TODAY, 21)]);
    expect(aliveTasks().every((t) => t.title === 'Wochenplanung')).toBe(true);
  });

  it('erzeugt bei erneutem Aufruf keine Duplikate', () => {
    const a = S().addTask({ title: 'W' });
    S().setRecurrence(a, weekly);
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    const n = S().tasks.length;
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    expect(S().tasks.length).toBe(n);
  });

  it('eine gelöschte Instanz wird nicht neu erzeugt', () => {
    const a = S().addTask({ title: 'W' });
    S().setRecurrence(a, weekly);
    const rid = task(a).recurrenceId!;
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    const next = aliveTasks().find((t) => t.recurrenceId === rid && t.date === addDaysKey(TODAY, 7))!;
    S().deleteTask(next.id);
    S().materializeRecurrences(addDaysKey(TODAY, 21));
    expect(aliveTasks().filter((t) => t.recurrenceId === rid && t.date === addDaysKey(TODAY, 7))).toHaveLength(0);
  });

  it('respektiert das Enddatum der Serie', () => {
    const a = S().addTask({ title: 'W' });
    S().setRecurrence(a, { ...weekly, end: addDaysKey(TODAY, 8) });
    S().materializeRecurrences(addDaysKey(TODAY, 30));
    expect(aliveTasks()).toHaveLength(2);
  });

  it('deleteRecurrence entfernt zukünftige offene Instanzen, behält heute', () => {
    const a = S().addTask({ title: 'W' });
    S().setRecurrence(a, weekly);
    const rid = task(a).recurrenceId!;
    S().materializeRecurrences(addDaysKey(TODAY, 14));
    S().deleteRecurrence(rid);
    const left = aliveTasks();
    expect(left).toHaveLength(1);
    expect(left[0].id).toBe(a);
    expect(left[0].recurrenceId).toBeNull();
  });
});

describe('deleteGoal', () => {
  it('setzt goalId der Aufgaben und Serien auf null', () => {
    const g = S().addGoal({ title: 'Ziel' });
    const a = S().addTask({ title: 'A', goalId: g });
    S().setRecurrence(a, { interval: 1, unit: 'day', pin: 'none', start: TODAY, end: TODAY, timezone: 'UTC' });
    S().deleteGoal(g);
    expect(S().goals.find((x) => x.id === g)!.deleted).toBe(true);
    expect(task(a).goalId).toBeNull();
    expect(S().recurrences.every((r) => r.goalId === null)).toBe(true);
  });

  it('Rückgängig stellt Ziel und Zuordnung wieder her', () => {
    const g = S().addGoal({ title: 'Ziel' });
    const a = S().addTask({ title: 'A', goalId: g });
    S().deleteGoal(g);
    expect(S().undo()).toBe('Ziel gelöscht');
    expect(task(a).goalId).toBe(g);
    expect(S().goals.find((x) => x.id === g)!.deleted).toBeFalsy();
  });
});

describe('updateSettings', () => {
  it('mischt Änderungen in die Einstellungen', () => {
    S().updateSettings({ theme: 'light', uiScale: 125 });
    expect(S().settings.theme).toBe('light');
    expect(S().settings.uiScale).toBe(125);
    expect(S().settings.weeklyGoalHours).toBe(20);
  });
});
