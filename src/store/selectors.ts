// React-Hooks, die gefilterte/sortierte Daten aus dem Store liefern.
import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useStore } from './store';
import type { DateKey, ID } from '../lib/types';

export const useGoals = () => {
  const goals = useStore((s) => s.goals);
  return useMemo(() => goals.filter((g) => !g.deleted).sort((a, b) => a.order - b.order), [goals]);
};
export const useActiveGoals = () => {
  const goals = useGoals();
  return useMemo(() => goals.filter((g) => !g.completedAt), [goals]);
};
export const useGoal = (id: ID | null | undefined) =>
  useStore((s) => (id ? s.goals.find((g) => g.id === id && !g.deleted) ?? null : null));

export const useTasks = () => {
  const tasks = useStore((s) => s.tasks);
  return useMemo(() => tasks.filter((t) => !t.deleted), [tasks]);
};
export const useTask = (id: ID | null | undefined) =>
  useStore((s) => (id ? s.tasks.find((t) => t.id === id && !t.deleted) ?? null : null));

/** Aufgaben eines Tages, sortiert nach order */
export const useTasksForDay = (day: DateKey) => {
  const tasks = useTasks();
  return useMemo(() => tasks.filter((t) => t.date === day).sort((a, b) => a.order - b.order), [tasks, day]);
};

export const useEntries = () => {
  const entries = useStore((s) => s.timeEntries);
  return useMemo(() => entries.filter((e) => !e.deleted), [entries]);
};
export const useRunningEntry = () => useStore((s) => s.timeEntries.find((e) => e.end === null && !e.deleted) ?? null);

export const useRecurrences = () => {
  const r = useStore((s) => s.recurrences);
  return useMemo(() => r.filter((x) => !x.deleted), [r]);
};

export const useSettings = () => useStore(useShallow((s) => s.settings));

export const useFolders = () => {
  const folders = useStore((s) => s.folders);
  return useMemo(() => folders.filter((f) => !f.deleted).sort((a, b) => a.order - b.order), [folders]);
};
