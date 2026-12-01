// Start-Seite (Spec 4): heutige Aufgaben links, Tages-Zeitleiste rechts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { DndContext, closestCenter, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { Task } from '../../lib/types';
import { useStore } from '../../store/store';
import { useActiveGoals, useEntries, useSettings, useTasks } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { ProgressBar } from '../../components/ui';
import { useNow } from '../../lib/hooks';
import { formatHours, hoursNumber } from '../../lib/format';
import { longDay, todayKey, weekStart } from '../../lib/date';
import { sumDay, sumWeek } from '../../lib/stats';
import { greeting } from '../../lib/greetings';
import { AddTaskInput } from './AddTaskInput';
import { TaskCard } from './TaskCard';
import { SortableTask, useTaskSensors } from './SortableTask';
import { GoalFilterButton, OtherToggleButton } from './FilterButtons';
import { DayTimeline } from './DayTimeline';
import { markDragEnd } from './taskUtils';
import './start.css';

/** Offene Aufgaben: überfällige (ältestes Datum zuerst), danach die von heute – jeweils nach order */
function sortOpen(list: Task[]) {
  return [...list].sort((a, b) => (a.date === b.date ? a.order - b.order : a.date.localeCompare(b.date)));
}

function StartHeader({ allDone }: { allDone: boolean }) {
  const entries = useEntries();
  const settings = useSettings();
  const hasRunning = entries.some((e) => e.end === null);
  const now = useNow(hasRunning ? 5000 : 60_000);
  const day = todayKey();
  const todayMs = sumDay(entries, day, { goalOnly: true, nowMs: now });
  const weekMs = sumWeek(entries, weekStart(day), { goalOnly: true, nowMs: now });
  const goalMs = settings.weeklyGoalHours * 3_600_000;
  // Begrüßung wie beim Öffnen eines Chats: persönlich, nach Tageszeit/Situation, stabil pro Tag
  const hello = greeting({ now: new Date(now), name: settings.displayName, allDone, running: hasRunning });

  return (
    <header className="start-head">
      <div className="start-hello">
        <h1 className="start-greeting">{hello}</h1>
        <div className="start-date">{longDay(day)}</div>
      </div>
      <div className="start-head-stats" title="Ziel-Stunden – heute und diese Woche">
        <div className="big-num start-today">
          {hoursNumber(todayMs)}
          <small>h heute</small>
        </div>
        <div className="start-week">
          <ProgressBar value={goalMs ? weekMs / goalMs : 0} width={96} />
          <span className="meta tabular">{formatHours(weekMs, settings.hourFormat)} diese Woche</span>
        </div>
      </div>
    </header>
  );
}

/** Sortierbare Liste offener Aufgaben + gestapelte erledigte */
function TaskSection({ open, done, empty }: { open: Task[]; done: Task[]; empty?: ReactNode }) {
  const sensors = useTaskSensors();
  const [expanded, setExpanded] = useState(false);
  const today = todayKey();
  const ids = useMemo(() => open.map((t) => t.id), [open]);

  const onDragEnd = (e: DragEndEvent) => {
    markDragEnd();
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const next = arrayMove(open, from, to);
    const moved = next[to];
    const store = useStore.getState();
    // Eine überfällige Aufgabe, die man zwischen heutige zieht, wird auf heute geholt
    const neighbour = next[to + 1] ?? next[to - 1];
    if (moved.date !== today && neighbour?.date === today) store.updateTask(moved.id, { date: today });
    const finalDate = moved.date !== today && neighbour?.date === today ? today : moved.date;
    store.reorderTasks(next.filter((t) => (t.id === moved.id ? finalDate : t.date) === finalDate).map((t) => t.id));
  };

  const showStack = done.length > 1 && !expanded;

  return (
    <>
      {open.length === 0 && done.length === 0 && empty}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} onDragCancel={markDragEnd}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <div className="start-list">
            {open.map((t) => (
              <SortableTask key={t.id} task={t} showDate={t.date < today} />
            ))}
          </div>
        </SortableContext>
      </DndContext>
      {done.length > 0 && (
        <div className="start-done">
          {showStack ? (
            <div className={`start-stack layers-${Math.min(done.length - 1, 2)}`}>
              <TaskCard task={done[0]} />
            </div>
          ) : (
            <div className="start-list">
              {done.map((t) => (
                <TaskCard key={t.id} task={t} />
              ))}
            </div>
          )}
          {done.length > 1 && (
            <button type="button" className="start-stack-toggle" onClick={() => setExpanded((v) => !v)}>
              {expanded ? (
                <>
                  Einklappen <Icon name="chevronUp" size={13} />
                </>
              ) : (
                <>
                  Alle anzeigen <span className="tabular">({done.length})</span> <Icon name="chevronDown" size={13} />
                </>
              )}
            </button>
          )}
        </div>
      )}
    </>
  );
}

export function StartPage() {
  const tasks = useTasks();
  const goals = useActiveGoals();
  const settings = useSettings();
  const filter = useUI((s) => s.goalFilter);
  const today = todayKey();

  // Wiederkehrende Aufgaben für die nächsten Wochen erzeugen
  useEffect(() => {
    useStore.getState().materializeRecurrences();
  }, []);

  // Als String, damit useMemo nur bei echter Änderung neu rechnet (Arrays sind jedes Mal neu)
  const filterKey = filter.filter((id) => goals.some((g) => g.id === id)).join(',');

  const { goalOpen, goalDone, otherOpen, otherDone } = useMemo(() => {
    // heute + überfällige offene Aufgaben; erledigte nur von heute
    const activeFilter = filterKey ? filterKey.split(',') : [];
    const relevant = tasks.filter((t) => t.date === today || (t.date < today && !t.doneAt));
    const byDone = (a: Task, b: Task) => (b.doneAt ?? '').localeCompare(a.doneAt ?? '');
    const goalTasks = relevant.filter((t) => t.goalId && (activeFilter.length === 0 || activeFilter.includes(t.goalId)));
    const other = relevant.filter((t) => !t.goalId);
    return {
      goalOpen: sortOpen(goalTasks.filter((t) => !t.doneAt)),
      goalDone: goalTasks.filter((t) => t.doneAt).sort(byDone),
      otherOpen: sortOpen(other.filter((t) => !t.doneAt)),
      otherDone: other.filter((t) => t.doneAt).sort(byDone),
    };
  }, [tasks, today, filterKey]);

  const hasGoals = goals.length > 0;
  // "Alles erledigt": es gab heute Aufgaben und keine ist mehr offen (auch keine überfällige)
  const allDone = useMemo(
    () => tasks.some((t) => t.date === today) && !tasks.some((t) => t.date <= today && !t.doneAt),
    [tasks, today],
  );

  return (
    <div className="page start-page">
      <StartHeader allDone={allDone} />
      <div className="start-grid">
        <div className="start-main">
          <section className="start-section">
            <div className="start-section-head">
              <h2 className="section-title">Ziel-Aufgaben</h2>
              {hasGoals && <GoalFilterButton />}
              <span className="start-section-line" />
            </div>
            {hasGoals ? (
              <>
                <AddTaskInput date={today} mode="goal" placeholder="Ziel-Aufgabe hinzufügen…" listenNewTask />
                <TaskSection
                  open={goalOpen}
                  done={goalDone}
                  empty={
                    <p className="start-hint">
                      Tippe eine Aufgabe und drücke <kbd className="kbd">Enter</kbd> – danach wählst du mit <b>#</b> das Ziel.
                    </p>
                  }
                />
              </>
            ) : (
              <div className="start-nogoals">
                <div className="start-nogoals-icon">
                  <Icon name="target" size={20} />
                </div>
                <div>
                  <div className="start-nogoals-title">Noch keine Ziele</div>
                  <div className="start-nogoals-sub">Ziele geben deinen Aufgaben eine Richtung – jede erfasste Stunde zahlt auf eines ein.</div>
                </div>
                <button type="button" className="btn btn-primary" onClick={() => useUI.getState().openGoalEditor('new')}>
                  <Icon name="plus" size={14} /> Erstes Ziel anlegen
                </button>
              </div>
            )}
          </section>

          <section className="start-section">
            <div className="start-section-head">
              <h2 className="section-title">Sonstiges</h2>
              <span className="start-section-line" />
              <OtherToggleButton />
            </div>
            {settings.showOther ? (
              <>
                <AddTaskInput date={today} mode="other" listenNewTask={!hasGoals} />
                <TaskSection open={otherOpen} done={otherDone} />
              </>
            ) : (
              <p className="start-hint">
                Ausgeblendet{otherOpen.length ? ` · ${otherOpen.length} offen` : ''}
              </p>
            )}
          </section>
        </div>
        <aside className="start-side">
          <DayTimeline />
        </aside>
      </div>
    </div>
  );
}
