// Zentraler App-Zustand mit Zustand (kleine State-Management-Library).
// Alle Daten-Änderungen laufen über die Actions hier. So bleiben Autosave,
// Rückgängig (Ctrl+Z) und später die Cloud-Sync an einer einzigen Stelle.
import { create } from 'zustand';
import type {
  DataState,
  DateKey,
  Goal,
  GoalFolder,
  ID,
  InsertPosition,
  Recurrence,
  Settings,
  Task,
  TimeEntry,
} from '../lib/types';
import { addInterval, browserTimezone, todayKey, addDaysKey } from '../lib/date';
import { newId } from '../lib/id';

export const GOAL_COLORS = [
  '#e3686a',
  '#e2895a',
  '#aac75a',
  '#5cc185',
  '#3ebfae',
  '#49b0d6',
  '#6090ea',
  '#8385e8',
  '#ad7ae2',
  '#d973bf',
];
export const DEFAULT_GOAL_COLOR = GOAL_COLORS[3];
export const OTHER_COLOR = '#8b8b93';

const now = () => new Date().toISOString();

export const defaultSettings = (): Settings => ({
  // leer: den Namen fragt der Begrüßungsbildschirm beim ersten Öffnen ab
  displayName: '',
  weeklyGoalHours: 20,
  hourFormat: 'decimal',
  clockFormat: '24',
  theme: 'dark',
  timezone: 'auto',
  planLayout: 'standard',
  uiScale: 100,
  reduceMotion: false,
  showOther: true,
  insertGoalTasks: 'bottom',
  insertOtherTasks: 'bottom',
  updatedAt: now(),
});

/** Einstellungen, die pro Gerät gelten und NICHT synchronisiert werden
 *  (z. B. iPhone kleiner als Laptop). */
export const DEVICE_SETTINGS = ['uiScale', 'planLayout'] as const satisfies readonly (keyof Settings)[];
type DeviceKey = (typeof DEVICE_SETTINGS)[number];

/** Gerätelokale Felder aus `local` übernehmen, alles andere aus `remote`. */
export function keepDeviceSettings(remote: Settings, local: Settings): Settings {
  const out = { ...remote };
  for (const k of DEVICE_SETTINGS) (out as Record<DeviceKey, unknown>)[k] = local[k];
  return out;
}

export const emptyData = (): DataState => ({
  goals: [],
  folders: [],
  tasks: [],
  recurrences: [],
  timeEntries: [],
  settings: defaultSettings(),
});

type Snapshot = Omit<DataState, 'settings'>;

/** Ein Datensatz, wie er in der Cloud-Tabelle "records" liegt */
export type SyncKind = 'goals' | 'folders' | 'tasks' | 'recurrences' | 'timeEntries' | 'settings';
export interface RemoteRow {
  kind: SyncKind;
  id: string;
  data: unknown;
  updated_at: string;
  deleted: boolean;
}

type Rec = { id: string; updatedAt: string; deleted?: boolean };

/**
 * "Last write wins": ein Remote-Datensatz ersetzt den lokalen nur, wenn er neuer
 * (oder gleich alt) ist. Reine Funktion → gut testbar.
 */
export function mergeList<T extends Rec>(local: T[], incoming: T[]): T[] {
  if (incoming.length === 0) return local;
  const map = new Map(local.map((r) => [r.id, r]));
  let changed = false;
  for (const r of incoming) {
    const cur = map.get(r.id);
    if (!cur || new Date(r.updatedAt).getTime() >= new Date(cur.updatedAt).getTime()) {
      if (cur && JSON.stringify(cur) === JSON.stringify(r)) continue;
      map.set(r.id, r);
      changed = true;
    }
  }
  return changed ? [...map.values()] : local;
}

export interface NewTaskInput {
  title: string;
  goalId?: ID | null;
  date?: DateKey;
  position?: InsertPosition;
  doneAt?: string | null;
}

export interface Store extends DataState {
  ready: boolean;
  undoStack: { label: string; snap: Snapshot }[];

  /** Ersetzt den gesamten Datenstand (Laden aus IndexedDB, Import) */
  load: (data: Partial<DataState>) => void;
  /** Übernimmt Datensätze aus der Cloud (Sync) – ohne Rückgängig-Eintrag */
  mergeRemote: (rows: RemoteRow[]) => void;

  // Ziele
  addGoal: (input: Partial<Goal> & { title: string }) => ID;
  updateGoal: (id: ID, patch: Partial<Goal>) => void;
  deleteGoal: (id: ID) => void;
  completeGoal: (id: ID) => void;
  reopenGoal: (id: ID) => void;
  reorderGoals: (orderedIds: ID[]) => void;

  // Ordner
  addFolder: (name: string) => ID;
  updateFolder: (id: ID, patch: Partial<GoalFolder>) => void;
  /** Löscht den Ordner; Ziele darin bleiben erhalten (ohne Ordner) */
  deleteFolder: (id: ID) => void;
  reorderFolders: (orderedIds: ID[]) => void;

  // Aufgaben
  addTask: (input: NewTaskInput) => ID;
  updateTask: (id: ID, patch: Partial<Task>) => void;
  deleteTask: (id: ID) => void;
  toggleTaskDone: (id: ID) => void;
  /** Verschiebt auf einen Tag; optional an Position vor `beforeId` (sonst ans Ende) */
  moveTask: (id: ID, date: DateKey, beforeId?: ID | null) => void;
  /** "Als erledigt nachtragen": Aufgabe abschließen und die Arbeitszeit start–end erfassen */
  completeWithTime: (id: ID, startIso: string, endIso: string) => void;
  /** Setzt die Reihenfolge der übergebenen Aufgaben (gleicher Tag) */
  reorderTasks: (orderedIds: ID[]) => void;

  // Timer / Zeiteinträge
  startTimer: (taskId: ID) => void;
  stopTimer: () => void;
  toggleTimer: (taskId: ID) => void;
  addEntry: (input: Omit<TimeEntry, 'id' | 'createdAt' | 'updatedAt'>) => ID;
  updateEntry: (id: ID, patch: Partial<TimeEntry>) => void;
  deleteEntry: (id: ID) => void;

  // Wiederholungen
  setRecurrence: (
    taskId: ID,
    rec: Pick<Recurrence, 'interval' | 'unit' | 'pin' | 'start' | 'end' | 'timezone'> | null,
  ) => void;
  deleteRecurrence: (id: ID) => void;
  /** Erzeugt fehlende Aufgaben aus Serien bis einschließlich `until` */
  materializeRecurrences: (until?: DateKey) => void;

  // Einstellungen
  updateSettings: (patch: Partial<Settings>) => void;

  // Rückgängig
  undo: () => string | null;
}

const snap = (s: DataState): Snapshot => ({
  goals: s.goals,
  folders: s.folders,
  tasks: s.tasks,
  recurrences: s.recurrences,
  timeEntries: s.timeEntries,
});

const touch = <T extends { updatedAt: string }>(r: T, patch: Partial<T>): T => ({ ...r, ...patch, updatedAt: now() });

const alive = <T extends { deleted?: boolean }>(arr: T[]) => arr.filter((x) => !x.deleted);

export const useStore = create<Store>()((set, get) => {
  /** Merkt sich den Stand vor einer Änderung für Ctrl+Z */
  const pushUndo = (label: string) =>
    set((s) => ({ undoStack: [...s.undoStack.slice(-29), { label, snap: snap(s) }] }));

  const orderForInsert = (date: DateKey, goalSection: boolean, position: InsertPosition) => {
    const sameDay = alive(get().tasks).filter((t) => t.date === date && (t.goalId !== null) === goalSection);
    if (sameDay.length === 0) return 0;
    const orders = sameDay.map((t) => t.order);
    return position === 'top' ? Math.min(...orders) - 1 : Math.max(...orders) + 1;
  };

  return {
    ...emptyData(),
    ready: false,
    undoStack: [],

    load: (data) =>
      set(() => ({
        goals: data.goals ?? [],
        folders: data.folders ?? [],
        tasks: data.tasks ?? [],
        recurrences: data.recurrences ?? [],
        timeEntries: data.timeEntries ?? [],
        settings: { ...defaultSettings(), ...(data.settings ?? {}) },
        ready: true,
        undoStack: [],
      })),

    mergeRemote: (rows) =>
      set((s) => {
        const by = (k: SyncKind) =>
          rows.filter((r) => r.kind === k).map((r) => ({ ...(r.data as object), deleted: r.deleted || undefined }) as Rec);
        const settingsRow = rows.filter((r) => r.kind === 'settings').pop();
        const remoteSettings = settingsRow?.data as Settings | undefined;
        return {
          goals: mergeList(s.goals, by('goals') as Goal[]),
          folders: mergeList(s.folders, by('folders') as GoalFolder[]),
          tasks: mergeList(s.tasks, by('tasks') as Task[]),
          recurrences: mergeList(s.recurrences, by('recurrences') as Recurrence[]),
          timeEntries: mergeList(s.timeEntries, by('timeEntries') as TimeEntry[]),
          settings:
            remoteSettings && remoteSettings.updatedAt >= s.settings.updatedAt
              ? keepDeviceSettings({ ...defaultSettings(), ...remoteSettings }, s.settings)
              : s.settings,
        };
      }),

    // ---------- Ziele ----------
    addGoal: (input) => {
      const id = newId();
      const t = now();
      const maxOrder = Math.max(0, ...get().goals.map((g) => g.order));
      const goal: Goal = {
        id,
        createdAt: t,
        updatedAt: t,
        description: '',
        color: DEFAULT_GOAL_COLOR,
        icon: { kind: 'symbol', value: 'target' },
        order: maxOrder + 1,
        completedAt: null,
        ...input,
      };
      set((s) => ({ goals: [...s.goals, goal] }));
      return id;
    },
    updateGoal: (id, patch) => set((s) => ({ goals: s.goals.map((g) => (g.id === id ? touch(g, patch) : g)) })),
    deleteGoal: (id) => {
      pushUndo('Ziel gelöscht');
      set((s) => ({
        goals: s.goals.map((g) => (g.id === id ? touch(g, { deleted: true }) : g)),
        tasks: s.tasks.map((t) => (t.goalId === id ? touch(t, { goalId: null }) : t)),
        recurrences: s.recurrences.map((r) => (r.goalId === id ? touch(r, { goalId: null }) : r)),
      }));
    },
    completeGoal: (id) => {
      pushUndo('Ziel abgeschlossen');
      get().updateGoal(id, { completedAt: now() });
    },
    reopenGoal: (id) => get().updateGoal(id, { completedAt: null }),
    reorderGoals: (ids) =>
      set((s) => ({
        goals: s.goals.map((g) => {
          const i = ids.indexOf(g.id);
          return i >= 0 && g.order !== i ? touch(g, { order: i }) : g;
        }),
      })),

    // ---------- Ordner ----------
    addFolder: (name) => {
      const id = newId();
      const t = now();
      const maxOrder = Math.max(0, ...get().folders.map((f) => f.order));
      const folder: GoalFolder = {
        id,
        createdAt: t,
        updatedAt: t,
        name: name.trim() || 'Neuer Ordner',
        order: maxOrder + 1,
        weeklyTargetHours: null,
        showTarget: false,
      };
      set((s) => ({ folders: [...s.folders, folder] }));
      return id;
    },
    updateFolder: (id, patch) =>
      set((s) => ({ folders: s.folders.map((f) => (f.id === id ? touch(f, patch) : f)) })),
    deleteFolder: (id) => {
      pushUndo('Ordner gelöscht');
      set((s) => ({
        folders: s.folders.map((f) => (f.id === id ? touch(f, { deleted: true }) : f)),
        goals: s.goals.map((g) => (g.folderId === id ? touch(g, { folderId: null }) : g)),
      }));
    },
    reorderFolders: (ids) =>
      set((s) => ({
        folders: s.folders.map((f) => {
          const i = ids.indexOf(f.id);
          return i >= 0 && f.order !== i ? touch(f, { order: i }) : f;
        }),
      })),

    // ---------- Aufgaben ----------
    addTask: ({ title, goalId = null, date = todayKey(), position = 'bottom', doneAt = null }) => {
      const id = newId();
      const t = now();
      const task: Task = {
        id,
        createdAt: t,
        updatedAt: t,
        title: title.trim(),
        goalId,
        date,
        order: orderForInsert(date, goalId !== null, position),
        doneAt,
        notes: '',
        recurrenceId: null,
      };
      set((s) => ({ tasks: [...s.tasks, task] }));
      return id;
    },
    updateTask: (id, patch) => set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? touch(t, patch) : t)) })),
    deleteTask: (id) => {
      pushUndo('Aufgabe gelöscht');
      const running = get().timeEntries.find((e) => e.end === null && e.taskId === id);
      if (running) get().stopTimer();
      set((s) => ({ tasks: s.tasks.map((t) => (t.id === id ? touch(t, { deleted: true }) : t)) }));
    },
    toggleTaskDone: (id) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      pushUndo(task.doneAt ? 'Aufgabe wieder geöffnet' : 'Aufgabe abgeschlossen');
      if (!task.doneAt) {
        const running = get().timeEntries.find((e) => e.end === null && e.taskId === id);
        if (running) get().stopTimer();
      }
      get().updateTask(id, { doneAt: task.doneAt ? null : now() });
    },
    moveTask: (id, date, beforeId = null) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      const siblings = alive(get().tasks)
        .filter((t) => t.date === date && t.id !== id && (t.goalId !== null) === (task.goalId !== null))
        .sort((a, b) => a.order - b.order);
      let order: number;
      const idx = beforeId ? siblings.findIndex((t) => t.id === beforeId) : -1;
      if (idx === -1) order = siblings.length ? siblings[siblings.length - 1].order + 1 : 0;
      else if (idx === 0) order = siblings[0].order - 1;
      else order = (siblings[idx - 1].order + siblings[idx].order) / 2;
      get().updateTask(id, { date, order });
    },
    completeWithTime: (id, startIso, endIso) => {
      const task = get().tasks.find((t) => t.id === id);
      if (!task) return;
      pushUndo('Als erledigt nachgetragen');
      const running = get().timeEntries.find((e) => e.end === null && !e.deleted && e.taskId === id);
      if (running) get().stopTimer();
      get().addEntry({ taskId: id, goalId: task.goalId, start: startIso, end: endIso });
      get().updateTask(id, { doneAt: endIso });
    },
    reorderTasks: (ids) =>
      set((s) => ({
        tasks: s.tasks.map((t) => {
          const i = ids.indexOf(t.id);
          return i >= 0 && t.order !== i ? touch(t, { order: i }) : t;
        }),
      })),

    // ---------- Timer ----------
    startTimer: (taskId) => {
      const task = get().tasks.find((t) => t.id === taskId);
      if (!task) return;
      get().stopTimer();
      get().addEntry({ taskId, goalId: task.goalId, start: now(), end: null });
    },
    stopTimer: () => {
      const t = now();
      set((s) => ({
        timeEntries: s.timeEntries
          .map((e) => (e.end === null && !e.deleted ? touch(e, { end: t }) : e))
          // Einträge unter 1 Sekunde verwerfen (versehentliches Doppelklicken)
          .map((e) =>
            e.end === t && new Date(t).getTime() - new Date(e.start).getTime() < 1000 ? touch(e, { deleted: true }) : e,
          ),
      }));
    },
    toggleTimer: (taskId) => {
      const running = get().timeEntries.find((e) => e.end === null && !e.deleted);
      if (running?.taskId === taskId) get().stopTimer();
      else get().startTimer(taskId);
    },
    addEntry: (input) => {
      const id = newId();
      const t = now();
      set((s) => ({ timeEntries: [...s.timeEntries, { ...input, id, createdAt: t, updatedAt: t }] }));
      return id;
    },
    updateEntry: (id, patch) =>
      set((s) => ({ timeEntries: s.timeEntries.map((e) => (e.id === id ? touch(e, patch) : e)) })),
    deleteEntry: (id) => {
      pushUndo('Zeiteintrag gelöscht');
      get().updateEntry(id, { deleted: true });
    },

    // ---------- Wiederholungen ----------
    setRecurrence: (taskId, rec) => {
      const task = get().tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (rec === null) {
        if (task.recurrenceId) get().deleteRecurrence(task.recurrenceId);
        return;
      }
      if (task.recurrenceId) {
        const rid = task.recurrenceId;
        set((s) => ({
          recurrences: s.recurrences.map((r) => (r.id === rid ? touch(r, { ...rec, title: task.title }) : r)),
        }));
      } else {
        const id = newId();
        const t = now();
        const r: Recurrence = { id, createdAt: t, updatedAt: t, title: task.title, goalId: task.goalId, ...rec };
        set((s) => ({ recurrences: [...s.recurrences, r] }));
        get().updateTask(taskId, { recurrenceId: id, date: rec.start });
      }
      get().materializeRecurrences();
    },
    deleteRecurrence: (id) => {
      pushUndo('Wiederholung beendet');
      const today = todayKey();
      set((s) => ({
        recurrences: s.recurrences.map((r) => (r.id === id ? touch(r, { deleted: true }) : r)),
        // zukünftige, offene Instanzen entfernen; Vergangenheit bleibt erhalten
        tasks: s.tasks.map((t) =>
          t.recurrenceId === id && !t.doneAt && t.date > today
            ? touch(t, { deleted: true })
            : t.recurrenceId === id
              ? touch(t, { recurrenceId: null })
              : t,
        ),
      }));
    },
    materializeRecurrences: (until = addDaysKey(todayKey(), 21)) => {
      const s = get();
      const created: Task[] = [];
      for (const r of alive(s.recurrences)) {
        // existierende Instanzen (auch gelöschte = vom Nutzer entfernt) nicht neu erzeugen
        const existing = new Set(s.tasks.filter((t) => t.recurrenceId === r.id).map((t) => t.date));
        let d = r.start;
        let guard = 0;
        while (d <= until && (!r.end || d <= r.end) && guard++ < 1000) {
          if (!existing.has(d)) {
            const t = now();
            const sameDay = [...s.tasks, ...created].filter((x) => x.date === d && !x.deleted);
            const orders = sameDay.map((x) => x.order);
            const order =
              r.pin === 'top' ? Math.min(0, ...orders) - 1 : r.pin === 'bottom' ? Math.max(0, ...orders) + 1 : orders.length;
            created.push({
              // feste ID je Serie+Tag: so erzeugen zwei Geräte dieselbe Instanz (keine Duplikate nach Sync)
              id: `rec-${r.id}-${d}`,
              createdAt: t,
              updatedAt: t,
              title: r.title,
              goalId: r.goalId,
              date: d,
              order,
              doneAt: null,
              notes: '',
              recurrenceId: r.id,
            });
          }
          d = addInterval(d, r.interval, r.unit);
        }
      }
      if (created.length) set((st) => ({ tasks: [...st.tasks, ...created] }));
    },

    // ---------- Einstellungen ----------
    updateSettings: (patch) =>
      set((s) => {
        // Nur Geräte-Einstellungen geändert → Zeitstempel nicht anheben (sonst würde der Abgleich
        // die geteilten Einstellungen unnötig als "neuer" markieren).
        const deviceOnly = Object.keys(patch).every((k) => (DEVICE_SETTINGS as readonly string[]).includes(k));
        return { settings: { ...s.settings, ...patch, updatedAt: deviceOnly ? s.settings.updatedAt : now() } };
      }),

    // ---------- Rückgängig ----------
    undo: () => {
      const stack = get().undoStack;
      const last = stack[stack.length - 1];
      if (!last) return null;
      const t = now();
      // wiederhergestellte Datensätze bekommen einen neuen Zeitstempel (wichtig für Sync)
      const restore = <T extends { id: string; updatedAt: string }>(prev: T[], cur: T[]): T[] => {
        const curMap = new Map(cur.map((x) => [x.id, x]));
        const prevIds = new Set(prev.map((x) => x.id));
        const restored = prev.map((p) => (curMap.get(p.id) === p ? p : { ...p, updatedAt: t }));
        // Datensätze, die nach dem Snapshot neu entstanden sind, als gelöscht markieren
        const extra = cur.filter((c) => !prevIds.has(c.id)).map((c) => ({ ...c, deleted: true, updatedAt: t }));
        return [...restored, ...extra];
      };
      set((s) => ({
        goals: restore(last.snap.goals, s.goals),
        folders: restore(last.snap.folders, s.folders),
        tasks: restore(last.snap.tasks, s.tasks),
        recurrences: restore(last.snap.recurrences, s.recurrences),
        timeEntries: restore(last.snap.timeEntries, s.timeEntries),
        undoStack: stack.slice(0, -1),
      }));
      return last.label;
    },
  };
});

export { browserTimezone };
