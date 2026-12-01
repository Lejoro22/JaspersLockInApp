// Kleiner, flüchtiger UI-Zustand nur für die Ziele: aktiver Tab + Feier-Banner + Ordner-Hilfen.
// Eigener Mini-Store, weil GoalEditor (global), GoalsPage und CommandBar ihn gemeinsam brauchen.
import { create } from 'zustand';
import type { ID } from '../../lib/types';

interface GoalsUI {
  tab: 'active' | 'done';
  setTab: (tab: 'active' | 'done') => void;
  /** Ziel, das gerade gefeiert wird (Banner sichtbar) */
  celebrateId: ID | null;
  celebrate: (id: ID | null) => void;
  /** Ordner, in dem das nächste "Neue Ziel" landen soll (Kachel "Neues Ziel" im Ordner) */
  pendingFolderId: ID | null;
  setPendingFolder: (id: ID | null) => void;
  /** Ordner, dessen Name gerade inline umbenannt wird (z. B. direkt nach dem Anlegen) */
  renameFolderId: ID | null;
  setRenameFolder: (id: ID | null) => void;
}

export const useGoalsUI = create<GoalsUI>()((set) => ({
  tab: 'active',
  setTab: (tab) => set({ tab }),
  celebrateId: null,
  celebrate: (celebrateId) => set({ celebrateId }),
  pendingFolderId: null,
  setPendingFolder: (pendingFolderId) => set({ pendingFolderId }),
  renameFolderId: null,
  setRenameFolder: (renameFolderId) => set({ renameFolderId }),
}));
