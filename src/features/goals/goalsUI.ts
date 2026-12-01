// Kleiner, flüchtiger UI-Zustand nur für die Ziele: aktiver Tab + Feier-Banner.
// Eigener Mini-Store, weil GoalEditor (global) und GoalsPage ihn gemeinsam brauchen.
import { create } from 'zustand';
import type { ID } from '../../lib/types';

interface GoalsUI {
  tab: 'active' | 'done';
  setTab: (tab: 'active' | 'done') => void;
  /** Ziel, das gerade gefeiert wird (Banner sichtbar) */
  celebrateId: ID | null;
  celebrate: (id: ID | null) => void;
}

export const useGoalsUI = create<GoalsUI>()((set) => ({
  tab: 'active',
  setTab: (tab) => set({ tab }),
  celebrateId: null,
  celebrate: (celebrateId) => set({ celebrateId }),
}));
