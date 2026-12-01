// Cloud-Sync mit Supabase ("local-first").
//
// So funktioniert es:
// 1. Die App arbeitet immer mit den lokalen Daten (schnell, offline-fähig).
// 2. Jede lokale Änderung merken wir uns als "dirty" (noch nicht hochgeladen).
// 3. Push: dirty Datensätze werden gebündelt in die Tabelle "records" hochgeladen.
// 4. Pull: wir holen alle Zeilen, die der Server seit dem letzten Abgleich gespeichert hat.
// 5. Konflikte: der Datensatz mit dem neueren updatedAt gewinnt ("last write wins").
// 6. Realtime: Supabase meldet Änderungen anderer Geräte sofort → Pull.
import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { get, set } from 'idb-keyval';
import { create } from 'zustand';
import { useStore, type RemoteRow, type SyncKind } from '../store/store';
import type { DataState } from '../lib/types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

/** true, wenn Supabase-Zugangsdaten hinterlegt sind (sonst läuft die App rein lokal) */
export const syncConfigured = Boolean(url && key);

export const supabase: SupabaseClient | null = syncConfigured
  ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true } })
  : null;

// ---------- Status für die Oberfläche ----------
export type SyncPhase = 'off' | 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error';
interface SyncStatus {
  phase: SyncPhase;
  email: string | null;
  lastSyncedAt: number | null;
  error: string | null;
  pending: number;
}
export const useSyncStatus = create<SyncStatus>()(() => ({
  phase: syncConfigured ? 'signed-out' : 'off',
  email: null,
  lastSyncedAt: null,
  error: null,
  pending: 0,
}));
const setStatus = (p: Partial<SyncStatus>) => useSyncStatus.setState(p);

// ---------- interner Zustand ----------
const KINDS: Exclude<SyncKind, 'settings'>[] = ['goals', 'folders', 'tasks', 'recurrences', 'timeEntries'];
type DirtyKey = `${SyncKind}:${string}`;

let userId: string | null = null;
let dirty = new Set<DirtyKey>();
let cursor: string | null = null; // server_updated_at der zuletzt geholten Zeile
let applyingRemote = false;
let pushTimer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let again = false;
let unsubscribeStore: (() => void) | null = null;
let channel: ReturnType<SupabaseClient['channel']> | null = null;

const metaKey = (uid: string) => `life-os-2:sync:${uid}`;
interface Meta {
  cursor: string | null;
  dirty: DirtyKey[];
}
const saveMeta = () => {
  if (userId) void set(metaKey(userId), { cursor, dirty: [...dirty] } satisfies Meta);
  setStatus({ pending: dirty.size });
};

/** Welche Datensätze haben sich zwischen zwei Store-Ständen geändert? */
export function diffKeys(prev: DataState, next: DataState): DirtyKey[] {
  const out: DirtyKey[] = [];
  for (const k of KINDS) {
    const a = prev[k] as { id: string }[];
    const b = next[k] as { id: string }[];
    if (a === b) continue;
    const old = new Map(a.map((r) => [r.id, r]));
    for (const r of b) if (old.get(r.id) !== r) out.push(`${k}:${r.id}`);
  }
  if (prev.settings !== next.settings) out.push('settings:settings');
  return out;
}

function rowFor(k: DirtyKey, s: DataState): Omit<RemoteRow, never> | null {
  const i = k.indexOf(':');
  const kind = k.slice(0, i) as SyncKind;
  const id = k.slice(i + 1);
  if (kind === 'settings') return { kind, id, data: s.settings, updated_at: s.settings.updatedAt, deleted: false };
  const rec = (s[kind] as { id: string; updatedAt: string; deleted?: boolean }[]).find((r) => r.id === id);
  if (!rec) return null;
  const { deleted, ...data } = rec;
  return { kind, id, data, updated_at: rec.updatedAt, deleted: Boolean(deleted) };
}

// ---------- Push / Pull ----------
async function push() {
  if (!supabase || !userId || dirty.size === 0) return;
  const state = useStore.getState();
  const keys = [...dirty].slice(0, 500);
  const rows = keys.map((k) => rowFor(k, state)).filter((r): r is RemoteRow => r !== null);
  if (rows.length) {
    const { error } = await supabase.from('records').upsert(rows, { onConflict: 'user_id,kind,id' });
    if (error) throw error;
  }
  // nur entfernen, was zwischendurch nicht erneut geändert wurde
  const after = useStore.getState();
  for (const k of keys) {
    const before = rowFor(k, state);
    const now = rowFor(k, after);
    if (!before || !now || before.updated_at === now.updated_at) dirty.delete(k);
  }
  saveMeta();
  if (dirty.size) await push();
}

async function pull() {
  if (!supabase || !userId) return;
  for (;;) {
    let q = supabase
      .from('records')
      .select('kind,id,data,updated_at,deleted,server_updated_at')
      .order('server_updated_at', { ascending: true })
      .limit(1000);
    if (cursor) q = q.gt('server_updated_at', cursor);
    const { data, error } = await q;
    if (error) throw error;
    if (!data || data.length === 0) break;
    applyingRemote = true;
    try {
      useStore.getState().mergeRemote(data as RemoteRow[]);
    } finally {
      applyingRemote = false;
    }
    cursor = (data[data.length - 1] as { server_updated_at: string }).server_updated_at;
    saveMeta();
    if (data.length < 1000) break;
  }
  useStore.getState().materializeRecurrences();
}

/** Ein kompletter Abgleich: erst hochladen, dann herunterladen. Läuft nie doppelt. */
export function syncNow(): Promise<void> {
  if (!supabase || !userId) return Promise.resolve();
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    if (!navigator.onLine) {
      setStatus({ phase: 'offline' });
      return;
    }
    setStatus({ phase: 'syncing', error: null });
    try {
      await push();
      await pull();
      setStatus({ phase: 'synced', lastSyncedAt: Date.now(), error: null });
    } catch (err) {
      console.error('Sync fehlgeschlagen', err);
      setStatus({ phase: navigator.onLine ? 'error' : 'offline', error: err instanceof Error ? err.message : String(err) });
    }
  })().finally(() => {
    running = null;
    if (again) {
      again = false;
      void syncNow();
    }
  });
  return running;
}

const schedulePush = () => {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void syncNow(), 1200);
};

// ---------- Start / Stopp pro Nutzer ----------
async function startFor(session: Session) {
  if (userId === session.user.id) return;
  stop();
  userId = session.user.id;
  setStatus({ email: session.user.email ?? null });

  const meta = await get<Meta>(metaKey(userId));
  cursor = meta?.cursor ?? null;
  dirty = new Set(meta?.dirty ?? []);
  if (!meta) {
    // erster Abgleich auf diesem Gerät: alles Lokale einmal hochladen (wird per "neuer gewinnt" zusammengeführt)
    const s = useStore.getState();
    for (const k of KINDS) for (const r of s[k] as { id: string }[]) dirty.add(`${k}:${r.id}`);
    dirty.add('settings:settings');
  }
  saveMeta();

  unsubscribeStore = useStore.subscribe((next, prev) => {
    if (applyingRemote) return;
    const keys = diffKeys(prev, next);
    if (!keys.length) return;
    keys.forEach((k) => dirty.add(k));
    saveMeta();
    schedulePush();
  });

  channel = supabase!
    .channel(`records-${userId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${userId}` }, () => void syncNow())
    .subscribe();

  await syncNow();
}

function stop() {
  unsubscribeStore?.();
  unsubscribeStore = null;
  if (channel) void supabase?.removeChannel(channel);
  channel = null;
  userId = null;
  dirty = new Set();
  cursor = null;
}

/** Einmal beim App-Start aufrufen */
export async function initSync() {
  if (!supabase) return;
  const { data } = await supabase.auth.getSession();
  if (data.session) void startFor(data.session);
  supabase.auth.onAuthStateChange((_event, session) => {
    if (session) void startFor(session);
    else {
      stop();
      setStatus({ phase: 'signed-out', email: null, lastSyncedAt: null, pending: 0 });
    }
  });
  // wieder online / App wieder im Vordergrund → abgleichen
  window.addEventListener('online', () => void syncNow());
  window.addEventListener('offline', () => setStatus({ phase: 'offline' }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncNow();
  });
}

// ---------- Login ----------
export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Sync ist nicht eingerichtet');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(translateAuthError(error.message));
}

export async function signUp(email: string, password: string): Promise<'signed-in' | 'confirm-email'> {
  if (!supabase) throw new Error('Sync ist nicht eingerichtet');
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw new Error(translateAuthError(error.message));
  return data.session ? 'signed-in' : 'confirm-email';
}

export async function signOut() {
  await syncNow();
  await supabase?.auth.signOut();
}

function translateAuthError(msg: string): string {
  if (/failed to fetch|network|load failed/i.test(msg)) return 'Keine Verbindung zum Server. Bist du online?';
  if (/invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort falsch.';
  if (/email not confirmed/i.test(msg)) return 'Bitte bestätige zuerst deine E-Mail-Adresse (Link im Postfach).';
  if (/already registered/i.test(msg)) return 'Für diese E-Mail gibt es schon ein Konto – melde dich an.';
  if (/password should be at least/i.test(msg)) return 'Das Passwort muss mindestens 6 Zeichen haben.';
  if (/signups not allowed/i.test(msg)) return 'Neue Registrierungen sind deaktiviert.';
  return msg;
}
