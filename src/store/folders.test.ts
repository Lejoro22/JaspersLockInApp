// Unit-Tests für die Ordner-Actions im Store. Ausführen: npx vitest run src/store
import { beforeEach, describe, expect, it } from 'vitest';
import { emptyData, useStore } from './store';

const S = () => useStore.getState();
const folder = (id: string) => S().folders.find((f) => f.id === id)!;
const goal = (id: string) => S().goals.find((g) => g.id === id)!;
const aliveSorted = () =>
  S()
    .folders.filter((f) => !f.deleted)
    .sort((a, b) => a.order - b.order)
    .map((f) => f.id);

beforeEach(() => {
  S().load(emptyData());
});

describe('addFolder', () => {
  it('legt Ordner hinten an, ohne Stundenziel', () => {
    const a = S().addFolder('Sport');
    const b = S().addFolder('Projekte');
    expect(aliveSorted()).toEqual([a, b]);
    expect(folder(a)).toMatchObject({ name: 'Sport', weeklyTargetHours: null, showTarget: false });
  });

  it('kürzt den Namen und setzt einen Standardnamen für leere Eingaben', () => {
    expect(folder(S().addFolder('  Uni  ')).name).toBe('Uni');
    expect(folder(S().addFolder('   ')).name).toBe('Neuer Ordner');
  });
});

describe('deleteFolder + undo', () => {
  it('Ziele bleiben erhalten (ohne Ordner) und Rückgängig stellt alles wieder her', () => {
    const f = S().addFolder('Sport');
    const g = S().addGoal({ title: 'Gym', folderId: f });
    const other = S().addGoal({ title: 'Lesen' });

    S().deleteFolder(f);
    expect(folder(f).deleted).toBe(true);
    expect(goal(g).deleted).toBeFalsy();
    expect(goal(g).folderId).toBeNull();
    expect(goal(other).folderId ?? null).toBeNull();

    expect(S().undo()).toBe('Ordner gelöscht');
    expect(folder(f).deleted).toBeFalsy();
    expect(goal(g).folderId).toBe(f);
  });
});

describe('reorderFolders', () => {
  it('übernimmt die neue Reihenfolge', () => {
    const a = S().addFolder('A');
    const b = S().addFolder('B');
    const c = S().addFolder('C');
    S().reorderFolders([c, a, b]);
    expect(aliveSorted()).toEqual([c, a, b]);
  });

  it('ein neuer Ordner landet nach dem Umsortieren weiterhin hinten', () => {
    const a = S().addFolder('A');
    const b = S().addFolder('B');
    S().reorderFolders([b, a]);
    const c = S().addFolder('C');
    expect(aliveSorted()).toEqual([b, a, c]);
  });
});

describe('updateFolder', () => {
  it('speichert Stundenziel und Einklapp-Zustand', () => {
    const f = S().addFolder('Projekte');
    S().updateFolder(f, { showTarget: true, weeklyTargetHours: 10, collapsed: true });
    expect(folder(f)).toMatchObject({ showTarget: true, weeklyTargetHours: 10, collapsed: true });
  });
});
