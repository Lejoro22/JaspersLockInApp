// Gemeinsame Befehle für Befehlsleiste und Tastenkürzel.
// Liegen an einer Stelle, damit "V" und der Eintrag in der Befehlsleiste garantiert dasselbe tun.
import type { NavigateFunction } from 'react-router-dom';
import { useStore } from '../../store/store';
import { useUI } from '../../store/ui';
import { addDaysKey, fmt, todayKey } from '../../lib/date';
import type { ID, PlanLayout } from '../../lib/types';

const toast = (msg: string, undo = false) => useUI.getState().showToast(msg, { undo });

export const PLAN_LAYOUTS: { value: PlanLayout; label: string }[] = [
  { value: 'compact', label: 'Kompakt' },
  { value: 'standard', label: 'Standard' },
  { value: 'comfortable', label: 'Komfortabel' },
  { value: 'wide', label: 'Breit' },
  { value: 'xwide', label: 'Extra breit' },
];

/** Neue Aufgabe: zur Startseite (falls nötig) und dort das Eingabefeld fokussieren */
export function newTask(navigate: NavigateFunction, pathname: string) {
  if (pathname === '/' || pathname === '/plan') {
    useUI.getState().requestNewTask();
    return;
  }
  navigate('/');
  // Warum verzögert? Die Startseite muss erst gemountet sein, sonst verpasst sie das Signal.
  setTimeout(() => useUI.getState().requestNewTask(), 50);
}

export function toggleOther() {
  const show = !useStore.getState().settings.showOther;
  useStore.getState().updateSettings({ showOther: show });
  toast(show ? 'Sonstige Aufgaben eingeblendet' : 'Sonstige Aufgaben ausgeblendet');
}

/** Hell ↔ Dunkel (bei "System" wird vom aktuell sichtbaren Design aus gewechselt) */
export function switchTheme() {
  const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  const next = current === 'light' ? 'dark' : 'light';
  useStore.getState().updateSettings({ theme: next });
  toast(next === 'light' ? 'Helles Design' : 'Dunkles Design');
}

export function setPlanLayout(v: PlanLayout) {
  useStore.getState().updateSettings({ planLayout: v });
  toast(`Planlayout: ${PLAN_LAYOUTS.find((l) => l.value === v)?.label}`);
}

export function undoLast() {
  const label = useStore.getState().undo();
  toast(label ? `Rückgängig: ${label}` : 'Nichts zum Rückgängigmachen');
}

// ---------- Aktionen auf eine einzelne Aufgabe (Kürzel unter dem Mauszeiger) ----------

const findTask = (id: ID) => useStore.getState().tasks.find((t) => t.id === id && !t.deleted);

export function toggleDone(id: ID) {
  const t = findTask(id);
  if (!t) return;
  useStore.getState().toggleTaskDone(id);
  toast(t.doneAt ? 'Aufgabe wieder geöffnet' : 'Aufgabe abgeschlossen', true);
}

export function deleteTask(id: ID) {
  if (!findTask(id)) return;
  useStore.getState().deleteTask(id);
  useUI.getState().setHoveredTask(null);
  toast('Aufgabe gelöscht', true);
}

/** Verschiebt auf heute (0), den nächsten Tag (1) oder die nächste Woche (7) */
export function shiftTask(id: ID, mode: 'today' | 'day' | 'week') {
  const t = findTask(id);
  if (!t) return;
  const today = todayKey();
  const date = mode === 'today' ? today : addDaysKey(t.date, mode === 'day' ? 1 : 7);
  if (date === t.date) {
    toast('Aufgabe ist schon für heute geplant');
    return;
  }
  useStore.getState().moveTask(id, date);
  const label =
    date === today ? 'heute' : date === addDaysKey(today, 1) ? 'morgen' : fmt(date, 'EEEE, d. MMMM');
  toast(`Auf ${label} verschoben`);
}
