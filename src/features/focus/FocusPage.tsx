// Fokus: ablenkungsfreier Vollbild-Timer für die laufende bzw. oberste offene Aufgabe.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { Chip, Floating, GoalDot, Kbd, MenuItem } from '../../components/ui';
import { RichText, richTextExpanded } from '../../components/RichText';
import { useEntries, useGoals, useRunningEntry, useTasks } from '../../store/selectors';
import { useStore } from '../../store/store';
import { useUI } from '../../store/ui';
import { sumDay } from '../../lib/stats';
import { todayKey } from '../../lib/date';
import { formatTimer } from '../../lib/format';
import { focusDoneLine } from '../../lib/greetings';
import { isTyping, modKey, useNow } from '../../lib/hooks';
import { lofi } from '../../lib/lofi';
import type { Goal, Task } from '../../lib/types';
import { LofiControl } from './LofiControl';
import './focus.css';

/** Nach so vielen ms ohne Mausbewegung verschwindet die Navigation */
const IDLE_MS = 2500;

export function FocusPage() {
  const navigate = useNavigate();
  const tasks = useTasks();
  const goals = useGoals();
  const running = useRunningEntry();
  const focusTaskId = useUI((s) => s.focusTaskId);
  const setFocusTask = useUI((s) => s.setFocusTask);
  const immersive = useUI((s) => s.immersive);
  const setImmersive = useUI((s) => s.setImmersive);
  const today = todayKey();

  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  // Offene Aufgaben von heute: erst Ziel-Aufgaben, dann Sonstiges – jeweils nach order
  const todayOpen = useMemo(() => {
    const open = tasks.filter((t) => t.date === today && !t.doneAt);
    const byOrder = (a: Task, b: Task) => a.order - b.order;
    return [...open.filter((t) => t.goalId).sort(byOrder), ...open.filter((t) => !t.goalId).sort(byOrder)];
  }, [tasks, today]);

  // Welche Aufgabe? 1. laufende, 2. ausgewählte, 3. oberste offene von heute
  const task = useMemo(() => {
    const runningTask = running?.taskId ? tasks.find((t) => t.id === running.taskId) : undefined;
    if (runningTask) return runningTask;
    const chosen = focusTaskId ? tasks.find((t) => t.id === focusTaskId && !t.doneAt) : undefined;
    return chosen ?? todayOpen[0] ?? null;
  }, [running, tasks, focusTaskId, todayOpen]);
  const goal = task?.goalId ? goalById.get(task.goalId) ?? null : null;
  const isRunning = !!task && running?.taskId === task.id;

  // ---------- Immersiver Modus ----------
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const arm = () => {
      clearTimeout(idleTimer.current);
      idleTimer.current = setTimeout(() => setImmersive(true), IDLE_MS);
    };
    const wake = () => {
      setImmersive(false);
      arm();
    };
    arm();
    window.addEventListener('mousemove', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      clearTimeout(idleTimer.current);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('pointerdown', wake);
      // Wichtig: beim Verlassen der Seite die Navigation wieder einblenden
      setImmersive(false);
    };
  }, [setImmersive]);

  // Die Musik gehört zur Fokus-Ansicht: beim Verlassen der Seite wird sie ausgeblendet
  useEffect(() => () => lofi.stop(), []);

  // ---------- Aktionen ----------
  const toggle = useCallback(() => {
    if (task) useStore.getState().toggleTimer(task.id);
  }, [task]);
  const complete = useCallback(() => {
    if (!task) return;
    useStore.getState().toggleTaskDone(task.id);
    // danach automatisch die nächste Aufgabe
    setFocusTask(null);
    useUI.getState().showToast('Aufgabe abgeschlossen', { undo: true });
  }, [task, setFocusTask]);

  // ---------- Tastatur ----------
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      // Esc im Notizfeld: nur den Editor verlassen
      if (isTyping(e)) {
        if (e.key === 'Escape' && (e.target as HTMLElement).closest('.focus-notes') && !richTextExpanded()) {
          (e.target as HTMLElement).blur();
        }
        return;
      }
      // Overlays (Dialoge, Befehlsleiste, Popover) haben Vorrang
      if (document.querySelector('.scrim, .floating') || richTextExpanded()) return;
      if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        complete();
      } else if (e.key.toLowerCase() === 'm' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        lofi.toggle();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        navigate('/');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [toggle, complete, navigate]);

  const taskId = task?.id;
  const onNotes = useCallback((html: string) => taskId && useStore.getState().updateTask(taskId, { notes: html }), [taskId]);
  const pick = (id: string) => {
    setFocusTask(id);
    // Läuft gerade ein Timer, wandert er mit zur neu gewählten Aufgabe
    if (running && running.taskId !== id) useStore.getState().startTimer(id);
  };

  return (
    <div className={`focus-page${immersive ? ' is-immersive' : ''}`} onScroll={() => setImmersive(true)}>
      <div className="focus-bar" aria-hidden={!immersive}>
        <button type="button" className="focus-back" onClick={() => navigate('/')} tabIndex={immersive ? 0 : -1}>
          <Icon name="arrowLeft" size={15} /> Zurück
        </button>
        <div className="focus-label">
          <span className={`focus-label-dot${isRunning ? ' on' : ''}`} />
          Fokus{goal ? ` · ${goal.title}` : task ? ' · Sonstiges' : ''}
        </div>
      </div>

      {!task ? (
        <FocusDone hadTasks={tasks.some((t) => t.date === today)} />
      ) : (
        <div className="focus-center">
          <div className="focus-meta">
            {goal ? (
              <Chip bordered>
                <GoalDot color={goal.color} />
                <span>{goal.title}</span>
              </Chip>
            ) : (
              <Chip bordered>
                <GoalDot color={null} />
                <span>Sonstiges</span>
              </Chip>
            )}
            <TaskSwitcher current={task} options={todayOpen} goalById={goalById} onPick={pick} />
          </div>
          <h1 className="focus-title">{task.title}</h1>
          <FocusTimer taskId={task.id} running={isRunning} />
          <div className="focus-actions">
            <button type="button" className="btn btn-primary btn-lg focus-btn" onClick={toggle}>
              <Icon name={isRunning ? 'pause' : 'play'} size={15} />
              {isRunning ? 'Pausieren' : 'Starten'}
            </button>
            <button type="button" className="btn btn-ghost btn-lg focus-btn" onClick={complete}>
              <Icon name="check" size={16} strokeWidth={2} /> Abschließen
            </button>
          </div>
          <LofiControl />
          <div className="focus-keys">
            <span>
              <Kbd>Leertaste</Kbd> {isRunning ? 'Pause' : 'Start'}
            </span>
            <span>
              <Kbd>M</Kbd> Musik
            </span>
            <span>
              <Kbd>{modKey}+Enter</Kbd> Abschließen
            </span>
            <span>
              <Kbd>Esc</Kbd> Zurück
            </span>
          </div>
          <div className="focus-notes">
            <RichText key={task.id} value={task.notes} onChange={onNotes} placeholder="Notizen, Gedanken, nächste Schritte …" />
          </div>
        </div>
      )}
    </div>
  );
}

/** Leerer Fokus: großer motivierender Spruch statt nüchterner Leer-Meldung */
function FocusDone({ hadTasks }: { hadTasks: boolean }) {
  const navigate = useNavigate();
  const entries = useEntries();
  // Seed pro Besuch: der Spruch rotiert zwischen Besuchen, springt aber nicht beim Rendern
  const [seed] = useState(() => String(Math.random()));
  const goalMs = sumDay(entries, todayKey(), { goalOnly: true, nowMs: Date.now() });
  const line = hadTasks ? focusDoneLine(goalMs, seed) : 'Bereit, wenn du es bist.';
  const newTask = () => {
    navigate('/');
    // Startseite muss erst gemountet sein, sonst verpasst sie das Signal
    setTimeout(() => useUI.getState().requestNewTask(), 50);
  };
  return (
    <div className="focus-center focus-done">
      <h1 className="focus-done-line">{line}</h1>
      <p className="focus-done-sub">{hadTasks ? 'Keine offenen Aufgaben mehr für heute' : 'Noch keine Aufgabe für heute'}</p>
      <div className="focus-done-actions">
        <button type="button" className="btn btn-ghost" onClick={newTask}>
          <Icon name="plus" size={14} /> Neue Aufgabe
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => navigate('/plan')}>
          <Icon name="calendar" size={14} /> Aufgabe für morgen planen
        </button>
      </div>
      <LofiControl />
    </div>
  );
}

/** Eigene Komponente, damit nur der Timer jede Sekunde neu rendert (nicht der Editor) */
function FocusTimer({ taskId, running }: { taskId: string; running: boolean }) {
  const entries = useEntries();
  const now = useNow(running ? 250 : 5000);
  const ms = sumDay(entries, todayKey(), { taskId, nowMs: now });
  return (
    <>
      <div className="focus-timer" role="timer" aria-live="off">
        {formatTimer(ms)}
      </div>
      <div className={`focus-status${running ? ' on' : ''}`}>{running ? 'Läuft' : 'Pausiert'}</div>
    </>
  );
}

/** Kleines Dropdown, um eine andere Aufgabe von heute zu fokussieren */
function TaskSwitcher({
  current,
  options,
  goalById,
  onPick,
}: {
  current: Task;
  options: Task[];
  goalById: Map<string, Goal>;
  onPick: (id: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  if (options.length < 2 && options[0]?.id === current.id) return null;
  return (
    <>
      <button
        type="button"
        className="focus-switch"
        onClick={(e) => setAnchor(anchor ? null : e.currentTarget)}
        aria-haspopup="menu"
        title="Andere Aufgabe fokussieren"
      >
        Wechseln <Icon name="chevronDown" size={12} />
      </button>
      <Floating anchor={anchor} open={!!anchor} onClose={() => setAnchor(null)} placement="bottom-start" width={300}>
        <div className="menu">
          <div className="menu-heading">Heute offen</div>
          {options.map((t) => {
            const g = t.goalId ? goalById.get(t.goalId) : null;
            return (
              <MenuItem
                key={t.id}
                active={t.id === current.id}
                onClick={() => {
                  onPick(t.id);
                  setAnchor(null);
                }}
              >
                <GoalDot color={g?.color} /> {t.title}
              </MenuItem>
            );
          })}
        </div>
      </Floating>
    </>
  );
}
