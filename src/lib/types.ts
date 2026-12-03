// Datenmodell der App. Jeder Datensatz hat id, updatedAt und deleted (Tombstone),
// damit später eine Cloud-Sync (z. B. Supabase) per "last write wins" möglich ist.

export type ID = string;
/** Kalendertag im Format YYYY-MM-DD (lokale Zeit). */
export type DateKey = string;
/** Zeitpunkt als ISO-String (UTC). */
export type ISO = string;

export interface BaseRecord {
  id: ID;
  createdAt: ISO;
  updatedAt: ISO;
  deleted?: boolean;
}

export type GoalIcon = { kind: 'symbol'; value: SymbolName } | { kind: 'emoji'; value: string };

export type SymbolName = 'rocket' | 'run' | 'book' | 'video' | 'target' | 'flame' | 'trophy' | 'sparkle';

export interface Goal extends BaseRecord {
  title: string;
  /** HTML aus dem Rich-Text-Editor */
  description: string;
  color: string;
  icon: GoalIcon;
  order: number;
  completedAt: ISO | null;
  /** Ordner/Kategorie (null = ohne Ordner) */
  folderId?: ID | null;
  /** Wochenziel in Stunden für dieses Ziel (null = keins) */
  weeklyTargetHours?: number | null;
  /** Stundenziel im Rückblick/auf der Kachel anzeigen */
  showTarget?: boolean;
}

/** Ordner, um Ziele zu gruppieren (z. B. "Sport", "Projekte") */
export interface GoalFolder extends BaseRecord {
  name: string;
  order: number;
  /** Wochenziel in Stunden für alle Ziele im Ordner zusammen (null = keins) */
  weeklyTargetHours: number | null;
  showTarget: boolean;
  /** im Ziele-Bereich eingeklappt */
  collapsed?: boolean;
}

export interface Task extends BaseRecord {
  title: string;
  goalId: ID | null;
  /** Tag, an dem die Aufgabe geplant ist */
  date: DateKey;
  /** Sortierung innerhalb eines Tages (kleiner = weiter oben) */
  order: number;
  doneAt: ISO | null;
  /** Notizen (HTML) – im Fokus-Modus bearbeitbar */
  notes: string;
  /** gehört zu einer Wiederholungs-Serie */
  recurrenceId: ID | null;
}

export type RecurrenceUnit = 'day' | 'week' | 'month' | 'year';
export type RecurrencePin = 'none' | 'top' | 'bottom';

export interface Recurrence extends BaseRecord {
  title: string;
  goalId: ID | null;
  interval: number;
  unit: RecurrenceUnit;
  pin: RecurrencePin;
  start: DateKey;
  end: DateKey | null;
  timezone: string;
}

export interface TimeEntry extends BaseRecord {
  taskId: ID | null;
  goalId: ID | null;
  start: ISO;
  /** null = Timer läuft gerade */
  end: ISO | null;
  /** nachträglich eingetragene Pause in Minuten (wird von der Dauer abgezogen) */
  pauseMin?: number;
}

export type ThemeSetting = 'dark' | 'light' | 'system';
export type PlanLayout = 'compact' | 'standard' | 'comfortable' | 'wide' | 'xwide';
export type InsertPosition = 'top' | 'bottom';

export interface Settings {
  displayName: string;
  weeklyGoalHours: number;
  hourFormat: 'decimal' | 'hm';
  clockFormat: '24' | '12';
  theme: ThemeSetting;
  timezone: 'auto' | string;
  planLayout: PlanLayout;
  uiScale: 100 | 110 | 125 | 150;
  reduceMotion: boolean;
  /** Aufgaben ohne Ziel ("Sonstiges") anzeigen */
  showOther: boolean;
  insertGoalTasks: InsertPosition;
  insertOtherTasks: InsertPosition;
  updatedAt: ISO;
}

export interface DataState {
  goals: Goal[];
  folders: GoalFolder[];
  tasks: Task[];
  recurrences: Recurrence[];
  timeEntries: TimeEntry[];
  settings: Settings;
}
