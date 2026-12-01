// Flüchtiger UI-Zustand (wird NICHT gespeichert): offene Overlays, Toasts, Filter, Hover.
import { create } from 'zustand';
import type { ID } from '../lib/types';

export interface Toast {
  id: number;
  message: string;
  /** zeigt "Rückgängig" + Ctrl+Z */
  undo?: boolean;
}

interface UI {
  toasts: Toast[];
  showToast: (message: string, opts?: { undo?: boolean }) => void;
  dismissToast: (id: number) => void;

  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  recurringListOpen: boolean;
  setRecurringListOpen: (open: boolean) => void;

  /** Ziel-Editor: 'new' = neues Ziel, id = bearbeiten, null = zu */
  goalEditor: ID | 'new' | null;
  openGoalEditor: (id: ID | 'new' | null) => void;

  /** Aufgabe unter dem Mauszeiger – Ziel für Einzeltasten-Kürzel (Leertaste, X, T, D, W) */
  hoveredTaskId: ID | null;
  setHoveredTask: (id: ID | null) => void;

  /** Filter auf Ziele (leer = alle) – Start & Plan */
  goalFilter: ID[];
  setGoalFilter: (ids: ID[]) => void;

  /** Aufgaben-Popover, das gerade offen ist */
  openTaskId: ID | null;
  setOpenTask: (id: ID | null) => void;

  /** Fokus: im Fokus-Bildschirm "Notizen" etc. – Aufgabe, die fokussiert wird (null = automatisch) */
  focusTaskId: ID | null;
  setFocusTask: (id: ID | null) => void;

  /** Neue Aufgabe anlegen (Kürzel N) – Seiten reagieren darauf und fokussieren ihr Eingabefeld */
  newTaskSignal: number;
  requestNewTask: () => void;

  /** Fokus-Ansicht: Navigation ausblenden */
  immersive: boolean;
  setImmersive: (v: boolean) => void;
}

let toastSeq = 1;

export const useUI = create<UI>()((set, get) => ({
  toasts: [],
  showToast: (message, opts = {}) => {
    const id = toastSeq++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, undo: opts.undo }] }));
    setTimeout(() => get().dismissToast(id), opts.undo ? 6000 : 3000);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  commandOpen: false,
  setCommandOpen: (commandOpen) => set({ commandOpen }),
  shortcutsOpen: false,
  setShortcutsOpen: (shortcutsOpen) => set({ shortcutsOpen }),
  recurringListOpen: false,
  setRecurringListOpen: (recurringListOpen) => set({ recurringListOpen }),

  goalEditor: null,
  openGoalEditor: (goalEditor) => set({ goalEditor }),

  hoveredTaskId: null,
  setHoveredTask: (hoveredTaskId) => set({ hoveredTaskId }),

  goalFilter: [],
  setGoalFilter: (goalFilter) => set({ goalFilter }),

  openTaskId: null,
  setOpenTask: (openTaskId) => set({ openTaskId }),

  focusTaskId: null,
  setFocusTask: (focusTaskId) => set({ focusTaskId }),

  newTaskSignal: 0,
  requestNewTask: () => set((s) => ({ newTaskSignal: s.newTaskSignal + 1 })),

  immersive: false,
  setImmersive: (immersive) => set({ immersive }),
}));
