import { describe, expect, it } from 'vitest';
import { FOCUS_DONE_LINES, dayPeriod, fillName, focusDoneLine, greeting, greetingCategory } from './greetings';

// Dienstag, 1. Dezember 2026
const tue = (h: number, m = 0) => new Date(2026, 11, 1, h, m);

describe('dayPeriod', () => {
  it('teilt den Tag in fünf Abschnitte', () => {
    expect(dayPeriod(5)).toBe('morning');
    expect(dayPeriod(10)).toBe('morning');
    expect(dayPeriod(11)).toBe('noon');
    expect(dayPeriod(14)).toBe('afternoon');
    expect(dayPeriod(18)).toBe('evening');
    expect(dayPeriod(23)).toBe('night');
    expect(dayPeriod(2)).toBe('night');
  });
});

describe('fillName', () => {
  it('setzt den Namen ein', () => {
    expect(fillName('Guten Morgen, {n}', 'Jasper')).toBe('Guten Morgen, Jasper');
  });
  it('lässt die Anrede ohne Namen weg', () => {
    expect(fillName('Guten Morgen, {n}', '')).toBe('Guten Morgen');
    expect(fillName('Bereit für eine Abendsession, {n}?', '  ')).toBe('Bereit für eine Abendsession?');
  });
});

describe('greeting', () => {
  it('ist stabil innerhalb derselben Tageszeit', () => {
    const a = greeting({ now: tue(8, 0), name: 'Jasper' });
    const b = greeting({ now: tue(9, 59), name: 'Jasper' });
    expect(a).toBe(b);
    expect(a).toContain('Jasper');
  });
  it('wählt Situationen vor Tageszeit', () => {
    expect(greetingCategory({ now: tue(20), name: 'J', running: true }).key).toBe('running');
    expect(greetingCategory({ now: tue(20), name: 'J', allDone: true }).key).toBe('done');
    expect(greetingCategory({ now: tue(20), name: 'J' }).key).toBe('evening');
  });
  it('kennt Montagmorgen und Wochenende', () => {
    expect(greetingCategory({ now: new Date(2026, 10, 30, 8), name: 'J' }).key).toBe('monday');
    expect(greetingCategory({ now: new Date(2026, 11, 5, 12), name: 'J' }).key).toBe('weekend');
  });
  it('funktioniert ohne Namen', () => {
    const g = greeting({ now: tue(8), name: '' });
    expect(g).not.toContain('{n}');
    expect(g).not.toMatch(/,\s*$/);
  });
});

describe('focusDoneLine', () => {
  it('liefert einen bekannten Spruch ohne erfasste Zeit', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      expect(FOCUS_DONE_LINES).toContain(focusDoneLine(0, seed));
    }
  });
  it('nennt manchmal die Stunden', () => {
    const lines = Array.from({ length: 30 }, (_, i) => focusDoneLine(3.5 * 3_600_000, `s${i}`));
    expect(lines.some((l) => l === '3,5 Stunden für deine Ziele. Stark.')).toBe(true);
  });
});
