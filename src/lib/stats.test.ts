// Unit-Tests für die Zeitauswertungen. Zeiten werden in lokaler Zeit gebaut
// (new Date(Jahr, Monat-1, Tag, Stunde, Minute)), weil auch die App in lokalen Kalendertagen rechnet.
import { describe, expect, it } from 'vitest';
import type { TimeEntry } from './types';
import { byGoal, byTask, entryDurationMs, goalSplit, goalStreak, longestSessionMs, overlapMs, runningEntry, sumAll, sumDay, sumWeek } from './stats';
import type { Goal } from './types';

const H = 3_600_000;
const M = 60_000;
const local = (d: number, h: number, min = 0) => new Date(2026, 10, d, h, min); // November 2026 (Monat 10 = Nov.)
const dec = (d: number, h: number, min = 0) => new Date(2026, 11, d, h, min);

let seq = 0;
function entry(start: Date, end: Date | null, goalId: string | null = null, extra: Partial<TimeEntry> = {}): TimeEntry {
  const t = new Date().toISOString();
  return {
    id: `e${seq++}`,
    createdAt: t,
    updatedAt: t,
    taskId: null,
    goalId,
    start: start.toISOString(),
    end: end ? end.toISOString() : null,
    ...extra,
  };
}

describe('sumDay', () => {
  it('teilt einen Eintrag über Mitternacht auf beide Tage auf', () => {
    // 29.11. 23:00 → 30.11. 01:30
    const e = entry(local(29, 23), local(30, 1, 30), 'g1');
    expect(sumDay([e], '2026-11-29')).toBe(1 * H);
    expect(sumDay([e], '2026-11-30')).toBe(1.5 * H);
    expect(sumDay([e], '2026-12-01')).toBe(0);
  });

  it('summiert mehrere Einträge und ignoriert gelöschte', () => {
    const a = entry(local(30, 9), local(30, 10));
    const b = entry(local(30, 14), local(30, 14, 30));
    const gone = entry(local(30, 15), local(30, 18), null, { deleted: true });
    expect(sumDay([a, b, gone], '2026-11-30')).toBe(1.5 * H);
  });
});

describe('sumWeek', () => {
  const week = '2026-11-30'; // Montag
  const goalEntry = entry(dec(1, 9), dec(1, 11), 'g1'); // 2h mit Ziel
  const otherEntry = entry(dec(2, 13), dec(2, 13, 45)); // 45m ohne Ziel
  const lastWeek = entry(local(25, 9), local(25, 12), 'g1'); // andere Woche
  // Sonntag 23:00 → Montag 01:00 der Folgewoche: nur 1h zählt in diese Woche
  const boundary = entry(dec(6, 23), dec(7, 1), 'g2');
  const all = [goalEntry, otherEntry, lastWeek, boundary];

  it('zählt alle Einträge der Woche (inkl. Teil über die Wochengrenze)', () => {
    expect(sumWeek(all, week)).toBe(2 * H + 45 * M + 1 * H);
  });
  it('goalOnly zählt nur Einträge mit Ziel', () => {
    expect(sumWeek(all, week, { goalOnly: true })).toBe(3 * H);
  });
  it('otherOnly zählt nur Einträge ohne Ziel', () => {
    expect(sumWeek(all, week, { otherOnly: true })).toBe(45 * M);
  });
  it('goalId filtert auf ein Ziel', () => {
    expect(sumWeek(all, week, { goalId: 'g2' })).toBe(1 * H);
  });
  it('Vorwoche ist getrennt', () => {
    expect(sumWeek(all, '2026-11-23')).toBe(3 * H);
  });
});

describe('laufender Eintrag', () => {
  const start = dec(1, 10);
  const running = entry(start, null, 'g1');
  const nowMs = dec(1, 11, 30).getTime();

  it('zählt bis nowMs', () => {
    expect(sumDay([running], '2026-12-01', { nowMs })).toBe(1.5 * H);
    expect(entryDurationMs(running, nowMs)).toBe(1.5 * H);
    expect(sumAll([running], { nowMs })).toBe(1.5 * H);
  });
  it('wird von runningEntry gefunden', () => {
    expect(runningEntry([entry(start, dec(1, 10, 5)), running])?.id).toBe(running.id);
  });
  it('zählt nichts, wenn nowMs vor dem Start liegt', () => {
    expect(overlapMs(running, dec(1, 0).getTime(), dec(2, 0).getTime(), dec(1, 9).getTime())).toBe(0);
  });
});

describe('byGoal', () => {
  it('sortiert absteigend und lässt Ziele ohne Zeit weg', () => {
    const t = new Date().toISOString();
    const g = (id: string): Goal => ({
      id,
      createdAt: t,
      updatedAt: t,
      title: id,
      description: '',
      color: '#fff',
      icon: { kind: 'symbol', value: 'target' },
      order: 0,
      completedAt: null,
    });
    const entries = [entry(dec(1, 9), dec(1, 10), 'a'), entry(dec(2, 9), dec(2, 12), 'b')];
    const res = byGoal(entries, [g('a'), g('b'), g('c')], '2026-11-30', '2026-12-07', dec(3, 0).getTime());
    expect(res.map((x) => x.goal.id)).toEqual(['b', 'a']);
    expect(res[0].ms).toBe(3 * H);
  });
});

describe('Rückblick-Erweiterungen', () => {
  const es = [
    entry(dec(1, 9), dec(1, 11), 'g1', { taskId: 't1' }),
    entry(dec(1, 14), dec(1, 14, 30), 'g2', { taskId: 't2' }),
    entry(dec(2, 9), dec(2, 10), 'g1', { taskId: 't2' }),
    entry(dec(2, 12), dec(2, 15), null, { taskId: null }),
    entry(local(30, 23), dec(1, 1), 'g1', { taskId: 't1' }), // über Mitternacht
  ];
  it('goalSplit summiert je Ziel nur innerhalb des Zeitraums', () => {
    const m = goalSplit(es, '2026-12-01', '2026-12-02', dec(5, 0).getTime());
    expect(m.get('g1')).toBe(3 * H); // 2h + 1h ab Mitternacht
    expect(m.get('g2')).toBe(30 * M);
  });
  it('byTask sortiert absteigend und ignoriert Einträge ohne Aufgabe', () => {
    const r = byTask(es, '2026-11-30', '2026-12-07', dec(5, 0).getTime());
    expect(r).toEqual([
      { taskId: 't1', ms: 4 * H },
      { taskId: 't2', ms: 90 * M },
    ]);
  });
  it('longestSessionMs nimmt den Anteil im Zeitraum', () => {
    expect(longestSessionMs(es, '2026-12-01', '2026-12-08', dec(5, 0).getTime())).toBe(3 * H);
    expect(longestSessionMs(es, '2026-12-01', '2026-12-02', dec(5, 0).getTime())).toBe(2 * H);
  });
  it('goalStreak zählt ab gestern, wenn heute noch leer ist', () => {
    const now = dec(3, 8).getTime();
    expect(goalStreak(es, '2026-12-03', now)).toBe(3); // 2.12., 1.12., 30.11.
    expect(goalStreak(es, '2026-12-02', now)).toBe(3);
    expect(goalStreak(es, '2026-12-05', now)).toBe(0);
  });
});

import type { TimeEntry as TE } from './types';
describe('Pause', () => {
  const base = { id: 'p', createdAt: '', updatedAt: '', taskId: null, goalId: null } as const;
  const e: TE = { ...base, start: '2026-12-01T10:00:00.000Z', end: '2026-12-01T11:00:00.000Z', pauseMin: 15 };
  it('zieht die Pause von der Dauer ab', () => {
    expect(entryDurationMs(e)).toBe(45 * 60_000);
  });
  it('verteilt die Pause anteilig auf Teilzeiträume', () => {
    const from = new Date('2026-12-01T10:00:00.000Z').getTime();
    expect(overlapMs(e, from, from + 30 * 60_000)).toBe(22.5 * 60_000);
  });
});
