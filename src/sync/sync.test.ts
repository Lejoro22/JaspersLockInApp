import { describe, expect, it, beforeEach } from 'vitest';
import { mergeList, useStore, emptyData } from '../store/store';
import { diffKeys } from './sync';

const rec = (id: string, updatedAt: string, extra: object = {}) => ({ id, updatedAt, ...extra });

describe('mergeList (last write wins)', () => {
  it('übernimmt neuere Remote-Version', () => {
    const out = mergeList([rec('a', '2026-01-01T10:00:00Z', { t: 'alt' })], [rec('a', '2026-01-01T11:00:00Z', { t: 'neu' })]);
    expect(out[0]).toMatchObject({ t: 'neu' });
  });
  it('behält neuere lokale Version', () => {
    const local = [rec('a', '2026-01-01T12:00:00Z', { t: 'lokal' })];
    const out = mergeList(local, [rec('a', '2026-01-01T11:00:00Z', { t: 'remote' })]);
    expect(out).toBe(local);
  });
  it('fügt unbekannte Datensätze hinzu', () => {
    const out = mergeList([rec('a', '2026-01-01T10:00:00Z')], [rec('b', '2026-01-01T10:00:00Z')]);
    expect(out.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });
  it('gibt dasselbe Array zurück, wenn sich nichts ändert', () => {
    const local = [rec('a', '2026-01-01T10:00:00Z')];
    expect(mergeList(local, [rec('a', '2026-01-01T10:00:00Z')])).toBe(local);
  });
});

describe('diffKeys', () => {
  beforeEach(() => useStore.getState().load(emptyData()));
  it('findet neue und geänderte Datensätze', () => {
    const before = useStore.getState();
    const id = useStore.getState().addTask({ title: 'Test' });
    const mid = useStore.getState();
    expect(diffKeys(before, mid)).toEqual([`tasks:${id}`]);
    useStore.getState().updateSettings({ weeklyGoalHours: 10 });
    expect(diffKeys(mid, useStore.getState())).toEqual(['settings:settings']);
  });
});

describe('mergeRemote', () => {
  beforeEach(() => useStore.getState().load(emptyData()));
  it('übernimmt Remote-Aufgaben inkl. Löschmarkierung', () => {
    const id = useStore.getState().addTask({ title: 'Lokal' });
    const task = useStore.getState().tasks[0];
    useStore.getState().mergeRemote([
      { kind: 'tasks', id, data: { ...task, title: 'Remote', updatedAt: '2999-01-01T00:00:00Z' }, updated_at: '2999-01-01T00:00:00Z', deleted: true },
    ]);
    const t = useStore.getState().tasks.find((x) => x.id === id)!;
    expect(t.title).toBe('Remote');
    expect(t.deleted).toBe(true);
  });

  it('behält Geräte-Einstellungen (Größe, Planlayout) lokal', () => {
    useStore.getState().updateSettings({ uiScale: 125, planLayout: 'wide' });
    const remote = { ...useStore.getState().settings, uiScale: 100, planLayout: 'compact', displayName: 'Remote', updatedAt: '2999-01-01T00:00:00Z' };
    useStore.getState().mergeRemote([{ kind: 'settings', id: 'settings', data: remote, updated_at: remote.updatedAt, deleted: false }]);
    const s = useStore.getState().settings;
    expect(s.displayName).toBe('Remote');
    expect(s.uiScale).toBe(125);
    expect(s.planLayout).toBe('wide');
  });
});

import { describeError } from './sync';
describe('describeError', () => {
  it('macht Supabase-Fehlerobjekte lesbar', () => {
    const msg = describeError({ message: 'relation "public.records" does not exist', code: '42P01' });
    expect(msg).toContain('schema.sql');
    expect(msg).toContain('42P01');
    expect(msg).not.toContain('[object Object]');
  });
});

describe('describeError – fehlende Rechte', () => {
  it('erkennt fehlendes GRANT', () => {
    expect(describeError({ message: 'permission denied for table records', code: '42501' })).toContain('GRANT');
  });
});
