// Plan-Seite "Woche planen" (Spec 5): horizontal scrollbare Tagesspalten mit Drag & Drop.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCenter,
  pointerWithin,
  useDroppable,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { DateKey, ID, PlanLayout, Task } from '../../lib/types';
import { useStore } from '../../store/store';
import { useActiveGoals, useSettings, useTasks } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { addDaysKey, fmt, todayKey } from '../../lib/date';
import { AddTaskInput } from '../start/AddTaskInput';
import { TaskCard } from '../start/TaskCard';
import { SortableTask, useTaskSensors } from '../start/SortableTask';
import { GoalFilterButton, OtherToggleButton } from '../start/FilterButtons';
import { markDragEnd } from '../start/taskUtils';
import './plan.css';

/** sichtbarer Bereich: 14 Tage zurück bis 28 Tage voraus */
const DAYS_BACK = 14;
const DAYS_AHEAD = 28;
const GAP = 12;

/**
 * Mindestbreite einer Spalte je Layout-Einstellung. Die echte Breite wird an den Container
 * angepasst, sodass eine ungerade Anzahl Spalten genau passt → heute steht exakt in der Mitte.
 */
const MIN_COL: Record<PlanLayout, number> = {
  compact: 122,
  standard: 158,
  comfortable: 190,
  wide: 230,
  xwide: 280,
};
const MOBILE_BP = 600;

/** Spaltenbreite für eine Containerbreite: größte ungerade Spaltenzahl, die mit der Mindestbreite passt */
export function fitColumns(containerW: number, minCol: number, pad = 32): { count: number; width: number } {
  if (containerW < MOBILE_BP) {
    // Handy: eine Spalte ≈ 85 % breit, Nachbartage schauen am Rand hervor
    return { count: 1, width: Math.round(containerW * 0.85) };
  }
  const avail = containerW - 2 * pad;
  let count = Math.floor((avail + GAP) / (minCol + GAP));
  if (count % 2 === 0) count -= 1;
  count = Math.max(3, Math.min(11, count));
  return { count, width: Math.floor((avail - (count - 1) * GAP) / count) };
}

const DAY_PREFIX = 'day:';

/**
 * Kollisionserkennung: Liegt der Zeiger über einer Karte, gewinnt die Karte (Einfügen davor);
 * sonst die Spalte unter dem Zeiger; sonst die nächstgelegene.
 */
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  if (hits.length) {
    const card = hits.find((h) => !String(h.id).startsWith(DAY_PREFIX));
    return card ? [card] : hits;
  }
  return closestCenter(args);
};

interface DayColumnProps {
  day: DateKey;
  width: number;
  goalTasks: Task[];
  otherTasks: Task[];
  showOther: boolean;
  otherOpen: boolean;
  onToggleOther: (day: DateKey) => void;
  onCreated: (day: DateKey, goalId: ID | null) => void;
  isToday: boolean;
  isPast: boolean;
  isOver: boolean;
}

const DayColumn = memo(function DayColumn({
  day,
  width,
  goalTasks,
  otherTasks,
  showOther,
  otherOpen,
  onToggleOther,
  onCreated,
  isToday,
  isPast,
  isOver,
}: DayColumnProps) {
  const { setNodeRef } = useDroppable({ id: DAY_PREFIX + day });
  const openOther = otherTasks.filter((t) => !t.doneAt).length;
  return (
    <section
      ref={setNodeRef}
      className={`plan-col${isToday ? ' today' : ''}${isPast ? ' past' : ''}${isOver ? ' over' : ''}`}
      style={{ width }}
      data-day={day}
      aria-label={fmt(day, 'EEEE, d. MMMM')}
    >
      <header className="plan-col-head">
        <span className="plan-col-wd">{fmt(day, 'EEEEEE')}</span>
        <span className="plan-col-num tabular">{fmt(day, 'd')}</span>
      </header>
      <div className="plan-col-body">
        <AddTaskInput
          date={day}
          mode="other"
          compact
          placeholder="Neue Aufgabe…"
          listenNewTask={isToday}
          positionSetting="insertGoalTasks"
          onCreated={(_, goalId) => onCreated(day, goalId)}
        />
        <SortableContext items={goalTasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <div className="plan-list">
            {goalTasks.map((t) => (
              <SortableTask key={t.id} task={t} compact />
            ))}
          </div>
        </SortableContext>
        {showOther && otherTasks.length > 0 && (
          <div className="plan-other">
            <button type="button" className={`plan-other-toggle${otherOpen ? ' open' : ''}`} onClick={() => onToggleOther(day)} aria-expanded={otherOpen}>
              <Icon name="chevronRight" size={12} />
              <span>Sonstiges</span>
              <span className="plan-other-count tabular">{openOther || otherTasks.length}</span>
            </button>
            {otherOpen && (
              <SortableContext items={otherTasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <div className="plan-list">
                  {otherTasks.map((t) => (
                    <SortableTask key={t.id} task={t} compact />
                  ))}
                </div>
              </SortableContext>
            )}
          </div>
        )}
      </div>
    </section>
  );
});

export function PlanPage() {
  const tasks = useTasks();
  const goals = useActiveGoals();
  const settings = useSettings();
  const filter = useUI((s) => s.goalFilter);
  const sensors = useTaskSensors();
  const today = todayKey();
  const scrollRef = useRef<HTMLDivElement>(null);
  // Containerbreite beobachten → Spaltenbreite passt sich an (Laptop, Vollbild, Handy)
  const [box, setBox] = useState({ w: 0, pad: 32 });
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // Seitenrand aus dem CSS lesen (Desktop 32px, Handy 16px), damit die Rechnung immer passt
    const measure = () => setBox({ w: el.clientWidth, pad: parseFloat(getComputedStyle(el).paddingLeft) || 0 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const containerW = box.w;
  const width = containerW ? fitColumns(containerW, MIN_COL[settings.planLayout] ?? MIN_COL.standard, box.pad).width : 200;

  const days = useMemo(
    () => Array.from({ length: DAYS_BACK + DAYS_AHEAD + 1 }, (_, i) => addDaysKey(today, i - DAYS_BACK)),
    [today],
  );

  // Serien-Instanzen für den ganzen sichtbaren Bereich erzeugen
  useEffect(() => {
    useStore.getState().materializeRecurrences(days[days.length - 1]);
  }, [days]);

  const filterKey = filter.filter((id) => goals.some((g) => g.id === id)).join(',');

  /** Aufgaben je Tag, getrennt in Ziel-Aufgaben und Sonstiges, sortiert: offen vor erledigt, dann order */
  const byDay = useMemo(() => {
    const active = filterKey ? filterKey.split(',') : [];
    const map = new Map<DateKey, { goal: Task[]; other: Task[] }>();
    for (const d of days) map.set(d, { goal: [], other: [] });
    for (const t of tasks) {
      const bucket = map.get(t.date);
      if (!bucket) continue;
      if (t.goalId) {
        if (active.length === 0 || active.includes(t.goalId)) bucket.goal.push(t);
      } else bucket.other.push(t);
    }
    const sort = (a: Task, b: Task) => (!!a.doneAt === !!b.doneAt ? a.order - b.order : a.doneAt ? 1 : -1);
    for (const b of map.values()) {
      b.goal.sort(sort);
      b.other.sort(sort);
    }
    return map;
  }, [tasks, days, filterKey]);

  // Aufgeklappte "Sonstiges"-Gruppen je Tag
  const [otherOpenDays, setOtherOpenDays] = useState<Set<DateKey>>(() => new Set());
  const toggleOther = useCallback(
    (day: DateKey) =>
      setOtherOpenDays((s) => {
        const n = new Set(s);
        if (n.has(day)) n.delete(day);
        else n.add(day);
        return n;
      }),
    [],
  );
  // Neue Aufgabe ohne Ziel → Gruppe aufklappen, damit man sie sieht
  const onCreated = useCallback((day: DateKey, goalId: ID | null) => {
    if (!goalId) setOtherOpenDays((s) => (s.has(day) ? s : new Set(s).add(day)));
  }, []);

  // ---------- Scrollen & Monatsanzeige ----------
  const todayIndex = DAYS_BACK;
  const [centerIndex, setCenterIndex] = useState(todayIndex);

  /** Position einer Spalte im Scroll-Inhalt (links) */
  const colLeft = (el: HTMLElement, col: HTMLElement) =>
    col.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;

  /** Heute in die Mitte: links vergangene Tage, rechts die nächsten */
  const scrollToToday = (smooth: boolean) => {
    const el = scrollRef.current;
    const col = el?.querySelector<HTMLElement>('.plan-col.today');
    if (!el || !col) return;
    const left = colLeft(el, col) + col.offsetWidth / 2 - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, left), behavior: smooth ? 'smooth' : 'auto' });
  };
  useLayoutEffect(() => {
    if (containerW) scrollToToday(false);
    // bei geänderter Spaltenbreite neu zentrieren
  }, [width]);

  const onScroll = () => {
    const el = scrollRef.current;
    const first = el?.querySelector<HTMLElement>('.plan-col');
    if (!el || !first) return;
    // Spalte in der Bildschirmmitte bestimmt die Monatsanzeige
    const mid = el.scrollLeft + el.clientWidth / 2 - colLeft(el, first);
    setCenterIndex(Math.min(days.length - 1, Math.max(0, Math.floor(mid / (width + GAP)))));
  };
  const monthLabel = fmt(days[centerIndex] ?? today, 'MMMM yyyy');

  // ---------- Drag & Drop ----------
  const [dragTask, setDragTask] = useState<Task | null>(null);
  const [overDay, setOverDay] = useState<DateKey | null>(null);
  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);

  const dayOf = (id: string | number | undefined): DateKey | null => {
    if (id === undefined) return null;
    const s = String(id);
    if (s.startsWith(DAY_PREFIX)) return s.slice(DAY_PREFIX.length);
    return taskById.get(s)?.date ?? null;
  };

  const onDragStart = (e: DragStartEvent) => {
    setDragTask(taskById.get(String(e.active.id)) ?? null);
    useUI.getState().setOpenTask(null);
  };
  const onDragOver = (e: DragOverEvent) => setOverDay(dayOf(e.over?.id));
  const onDragEnd = (e: DragEndEvent) => {
    markDragEnd();
    setDragTask(null);
    setOverDay(null);
    const task = taskById.get(String(e.active.id));
    const overId = e.over ? String(e.over.id) : null;
    if (!task || !overId || overId === task.id) return;
    const targetDay = dayOf(overId);
    if (!targetDay) return;
    const store = useStore.getState();
    const bucket = byDay.get(targetDay);
    const list = bucket ? (task.goalId ? bucket.goal : bucket.other) : [];
    const overTask = taskById.get(overId);

    if (targetDay === task.date && overTask && list.some((t) => t.id === overTask.id)) {
      // Umsortieren innerhalb derselben Liste
      const ids = list.map((t) => t.id);
      store.reorderTasks(arrayMove(ids, ids.indexOf(task.id), ids.indexOf(overTask.id)));
      return;
    }
    if (targetDay === task.date && !overTask) return; // auf die eigene Spalte fallen gelassen
    // Anderer Tag: vor die Karte, auf die gezogen wurde (gleiche Gruppe), sonst ans Ende
    const before = overTask && (overTask.goalId !== null) === (task.goalId !== null) ? overTask.id : null;
    store.moveTask(task.id, targetDay, before);
    if (!task.goalId) setOtherOpenDays((s) => new Set(s).add(targetDay));
  };
  const onDragCancel = () => {
    markDragEnd();
    setDragTask(null);
    setOverDay(null);
  };

  return (
    <div className="plan-page" style={{ '--plan-col': `${width}px` } as CSSProperties}>
      <div className="plan-top">
        <div className="plan-title-wrap">
          <h1 className="page-title">Woche planen</h1>
          {goals.length > 0 && <GoalFilterButton />}
        </div>
        <div className="plan-actions">
          <span className="plan-month">{monthLabel}</span>
          <button type="button" className="btn" onClick={() => scrollToToday(true)}>
            Heute
          </button>
          <button
            type="button"
            className="btn plan-rec-btn"
            onClick={() => useUI.getState().setRecurringListOpen(true)}
            title="Wiederkehrende Aufgaben"
          >
            <Icon name="repeat" size={14} />
            <span className="plan-rec-label">Wiederkehrende Aufgaben</span>
          </button>
          <OtherToggleButton />
        </div>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={collision}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={onDragCancel}
      >
        <div className="plan-scroll" ref={scrollRef} onScroll={onScroll}>
          <div className="plan-board">
            {days.map((d) => {
              const b = byDay.get(d)!;
              return (
                <DayColumn
                  key={d}
                  day={d}
                  width={width}
                  goalTasks={b.goal}
                  otherTasks={b.other}
                  showOther={settings.showOther}
                  otherOpen={otherOpenDays.has(d)}
                  onToggleOther={toggleOther}
                  onCreated={onCreated}
                  isToday={d === today}
                  isPast={d < today}
                  isOver={!!dragTask && overDay === d && dragTask.date !== d}
                />
              );
            })}
          </div>
        </div>
        {/* Overlay: die gezogene Karte schwebt über allen Spalten (sonst würde sie im Scroll-Bereich abgeschnitten) */}
        <DragOverlay dropAnimation={{ duration: 160, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' }}>
          {dragTask ? (
            <div className="plan-overlay" style={{ width }}>
              <TaskCard task={dragTask} compact />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
