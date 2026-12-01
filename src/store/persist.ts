// Lokale Speicherung in IndexedDB (Browser-Datenbank, funktioniert offline).
// Jede Änderung im Store wird nach kurzer Verzögerung automatisch gespeichert (Autosave).
// Später kann hier eine Cloud-Sync (Supabase) andocken: alle Datensätze haben
// id + updatedAt + deleted, das reicht für eine "last write wins"-Synchronisation.
import { get, set } from 'idb-keyval';
import { useStore, emptyData } from './store';
import type { DataState } from '../lib/types';

const KEY = 'life-os-2:data:v1';
export const SCHEMA_VERSION = 1;

let saveTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<(saving: boolean) => void>();
export const onSaveState = (fn: (saving: boolean) => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};

export const pickData = (s: DataState): DataState => ({
  goals: s.goals,
  folders: s.folders,
  tasks: s.tasks,
  recurrences: s.recurrences,
  timeEntries: s.timeEntries,
  settings: s.settings,
});

export async function initPersistence() {
  let data: Partial<DataState> | undefined;
  try {
    data = await get<DataState>(KEY);
  } catch (err) {
    console.error('IndexedDB nicht verfügbar', err);
  }
  useStore.getState().load(data ?? emptyData());
  useStore.getState().materializeRecurrences();

  useStore.subscribe((s, prev) => {
    if (
      s.goals === prev.goals &&
      s.folders === prev.folders &&
      s.tasks === prev.tasks &&
      s.recurrences === prev.recurrences &&
      s.timeEntries === prev.timeEntries &&
      s.settings === prev.settings
    )
      return;
    listeners.forEach((l) => l(true));
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 300);
  });
  window.addEventListener('pagehide', () => void flush());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush();
  });
}

export async function flush() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  try {
    await set(KEY, pickData(useStore.getState()));
  } finally {
    listeners.forEach((l) => l(false));
  }
}

/** Export als JSON-Datei (Backup) */
export function exportJson(): string {
  return JSON.stringify({ app: 'life-os-2', version: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: pickData(useStore.getState()) }, null, 2);
}

/** Import aus JSON-Datei – ersetzt alle lokalen Daten */
export function importJson(text: string) {
  const parsed = JSON.parse(text);
  const data: DataState = parsed?.data ?? parsed;
  if (!Array.isArray(data.goals) || !Array.isArray(data.tasks)) throw new Error('Ungültige Backup-Datei');
  useStore.getState().load(data);
}
