// EIN globaler Tastatur-Listener für alle App-Kürzel (Spec Kap. 11).
// Warum zentral? So kann kein Kürzel doppelt auslösen, und die Regeln
// ("nicht beim Tippen", "nicht wenn ein Dialog offen ist") gelten überall gleich.
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useUI } from '../../store/ui';
import { useStore } from '../../store/store';
import { NAV } from '../../layout/Header';
import { isTyping } from '../../lib/hooks';
import { deleteTask, newTask, shiftTask, toggleDone, toggleOther, undoLast } from './actions';

const GO: Record<string, string> = Object.fromEntries(NAV.map((n) => [n.key.toLowerCase(), n.to]));

/** Ist gerade ein Dialog, Popover oder die Befehlsleiste offen? */
function overlayOpen(): boolean {
  const ui = useUI.getState();
  return (
    ui.commandOpen ||
    ui.shortcutsOpen ||
    ui.recurringListOpen ||
    ui.goalEditor !== null ||
    document.querySelector('.scrim, .floating') !== null
  );
}

export function GlobalHotkeys() {
  const navigate = useNavigate();
  const location = useLocation();
  // Ref statt Abhängigkeit: der Listener wird nur einmal registriert, kennt aber immer den aktuellen Pfad
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const ui = useUI.getState();
      const path = pathRef.current;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      // --- Kürzel, die auch beim Tippen funktionieren ---
      if (mod && !e.shiftKey && !e.altKey && key === 'k') {
        e.preventDefault();
        ui.setShortcutsOpen(false);
        ui.setCommandOpen(!ui.commandOpen);
        return;
      }
      if (mod && !e.altKey && key === ',') {
        e.preventDefault();
        ui.setCommandOpen(false);
        ui.setShortcutsOpen(false);
        navigate('/settings');
        return;
      }

      // Ab hier: nichts auslösen, solange in ein Feld getippt wird
      if (isTyping(e)) return;

      // Rückgängig (in Eingabefeldern bleibt das normale Text-Undo erhalten – siehe isTyping oben)
      if (mod && !e.shiftKey && !e.altKey && key === 'z') {
        if (ui.commandOpen || ui.goalEditor !== null) return;
        e.preventDefault();
        undoLast();
        return;
      }

      if (overlayOpen()) return;

      const hovered = ui.hoveredTaskId;
      const hoveredAlive = hovered ? useStore.getState().tasks.some((t) => t.id === hovered && !t.deleted) : false;

      if (mod && !e.shiftKey && !e.altKey && key === 'Backspace') {
        if (!hovered || !hoveredAlive) return;
        e.preventDefault();
        deleteTask(hovered);
        return;
      }

      // --- Tab / Shift+Tab: Ansichten wechseln ---
      // Nur wenn nichts fokussiert ist. Sonst bleibt Tab die normale Tastatur-Navigation
      // zwischen Buttons/Links (wichtig für Barrierefreiheit).
      if (key === 'Tab' && !mod && !e.altKey) {
        const active = document.activeElement;
        if (active && active !== document.body && active !== document.documentElement) return;
        e.preventDefault();
        const idx = NAV.findIndex((n) => (n.to === '/' ? path === '/' : path.startsWith(n.to)));
        const len = NAV.length;
        const next = e.shiftKey ? (idx <= 0 ? len - 1 : idx - 1) : (idx + 1) % len;
        navigate(NAV[next].to);
        return;
      }

      if (mod || e.altKey) return;

      // "?" entsteht je nach Tastatur mit Shift – deshalb vor der Shift-Prüfung
      if (key === '?') {
        e.preventDefault();
        ui.setShortcutsOpen(true);
        return;
      }
      if (e.shiftKey) return;

      // --- Aufgabe unter dem Mauszeiger ---
      if (hovered && hoveredAlive) {
        if (key === ' ') {
          // Auf /focus steuert die Fokus-Seite die Leertaste selbst
          if (path === '/focus') return;
          e.preventDefault();
          useStore.getState().toggleTimer(hovered);
          return;
        }
        if (key === 'x') {
          e.preventDefault();
          toggleDone(hovered);
          return;
        }
        if (key === 't' || key === 'd' || key === 'w') {
          e.preventDefault();
          shiftTask(hovered, key === 't' ? 'today' : key === 'd' ? 'day' : 'week');
          return;
        }
      }

      // --- Navigation per Einzeltaste ---
      if (GO[key]) {
        e.preventDefault();
        if (path !== GO[key]) navigate(GO[key]);
        return;
      }
      if (key === 'n') {
        e.preventDefault();
        newTask(navigate, path);
        return;
      }
      if (key === 'v') {
        e.preventDefault();
        toggleOther();
        return;
      }
      // Esc auf /focus behandelt die Fokus-Seite selbst – hier nichts tun
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate]);

  return null;
}
