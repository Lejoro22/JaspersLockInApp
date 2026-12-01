// Ziele-Seite: Statistik, Tabs Aktiv/Abgeschlossen, sortierbare Ziel-Kacheln.
import { useMemo } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '../../components/Icon';
import { GoalIconView, Segmented } from '../../components/ui';
import { useEntries, useGoals, useSettings } from '../../store/selectors';
import { useStore } from '../../store/store';
import { useUI } from '../../store/ui';
import { dailySeries, sumAll, sumWeek } from '../../lib/stats';
import { isoToKey, mediumDate, todayKey, weekStart } from '../../lib/date';
import { formatHours, twoDigits } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import type { Goal, TimeEntry } from '../../lib/types';
import { useGoalsUI } from './goalsUI';
import { CelebrationBanner } from './CelebrationBanner';
import './goals.css';

export function GoalsPage() {
  const goals = useGoals();
  const entries = useEntries();
  const settings = useSettings();
  const tab = useGoalsUI((s) => s.tab);
  const setTab = useGoalsUI((s) => s.setTab);
  const openGoalEditor = useUI((s) => s.openGoalEditor);
  const reorderGoals = useStore((s) => s.reorderGoals);
  // alle 30 s neu rechnen, damit ein laufender Timer in die Zahlen einfließt
  const now = useNow(30_000);

  const active = useMemo(() => goals.filter((g) => !g.completedAt), [goals]);
  const done = useMemo(
    () => goals.filter((g) => g.completedAt).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
    [goals],
  );
  const goalIds = useMemo(() => new Set(goals.map((g) => g.id)), [goals]);
  const totalGoalMs = useMemo(
    () => sumAll(entries.filter((e) => e.goalId && goalIds.has(e.goalId)), { nowMs: now }),
    [entries, goalIds, now],
  );

  // Sensoren: Maus erst ab 5 px Bewegung ziehen (sonst wäre jeder Klick ein Drag),
  // Touch mit kurzer Verzögerung, damit man normal scrollen kann.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    const ids = active.map((g) => g.id);
    const from = ids.indexOf(String(e.active.id));
    const to = ids.indexOf(String(e.over.id));
    if (from < 0 || to < 0) return;
    // abgeschlossene Ziele hinten anhängen, damit ihre Reihenfolge erhalten bleibt
    reorderGoals([...arrayMove(ids, from, to), ...done.map((g) => g.id)]);
  };

  const list = tab === 'active' ? active : done;

  return (
    <div className="page goals-page">
      <CelebrationBanner />

      <header className="goals-head">
        <div>
          <h1 className="page-title">Ziele</h1>
          <p className="goals-subtitle">Gib deiner Zeit einen Sinn. Schaffe Raum für das, was als Nächstes kommt.</p>
        </div>
        <button type="button" className="btn btn-primary goals-new-btn" onClick={() => openGoalEditor('new')}>
          <Icon name="plus" size={14} strokeWidth={2} /> Neues Ziel
        </button>
      </header>

      <div className="goals-stats">
        <div className="goals-stat">
          <div className="goals-stat-num">{formatHours(totalGoalMs, settings.hourFormat)}</div>
          <div className="goals-stat-label">Ziel-Stunden · insgesamt</div>
        </div>
        <div className="goals-stat">
          <div className="goals-stat-num">{twoDigits(active.length)}</div>
          <div className="goals-stat-label">In Arbeit</div>
        </div>
        <div className="goals-stat">
          <div className="goals-stat-num">
            <Icon name="trophy" size={18} className="goals-stat-trophy" />
            {twoDigits(done.length)}
          </div>
          <div className="goals-stat-label">Abgeschlossene Ziele</div>
        </div>
      </div>

      <div className="goals-tabs">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: `Aktiv · ${active.length}` },
            { value: 'done', label: `Abgeschlossen · ${done.length}` },
          ]}
        />
        <span key={tab} className="goals-quote">
          {tab === 'active' ? 'Kleine Schritte. Bedeutende Ergebnisse.' : 'Meilensteine, die bleiben.'}
        </span>
      </div>

      {tab === 'active' ? (
        <>
          <p className="goals-hint">
            Klicke auf ein Ziel, um es zu bearbeiten oder abzuschließen. Ziehe es, um die Reihenfolge zu ändern.
          </p>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={active.map((g) => g.id)} strategy={rectSortingStrategy}>
              <div className="goals-grid">
                {active.map((g) => (
                  <SortableTile key={g.id} goal={g} entries={entries} now={now} onOpen={() => openGoalEditor(g.id)} />
                ))}
                <button type="button" className="goals-tile goals-tile-new" onClick={() => openGoalEditor('new')}>
                  <Icon name="plus" size={18} />
                  <span>Neues Ziel</span>
                </button>
              </div>
            </SortableContext>
          </DndContext>
        </>
      ) : (
        <>
          <p className="goals-hint">
            <Icon name="trophy" size={13} className="goals-hint-trophy" /> Sieh, wie weit du gekommen bist.
          </p>
          {list.length === 0 ? (
            <div className="goals-empty">
              <div className="goals-empty-trophy">
                <Icon name="trophy" size={28} strokeWidth={1.4} />
              </div>
              <div className="goals-empty-title">Hier finden deine Meilensteine ihren Platz</div>
              <div className="goals-empty-sub">Schließe ein Ziel ab, und es erscheint hier – mit allen Stunden, die du investiert hast.</div>
            </div>
          ) : (
            <div className="goals-grid">
              {done.map((g) => (
                <GoalTile key={g.id} goal={g} entries={entries} now={now} onOpen={() => openGoalEditor(g.id)} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

interface TileProps {
  goal: Goal;
  entries: TimeEntry[];
  now: number;
  onOpen: () => void;
}

function SortableTile(props: TileProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.goal.id });
  return (
    <GoalTile
      {...props}
      dragRef={setNodeRef}
      dragging={isDragging}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      dragProps={{ ...attributes, ...listeners }}
    />
  );
}

function GoalTile({
  goal,
  entries,
  now,
  onOpen,
  dragRef,
  dragging,
  style,
  dragProps,
}: TileProps & {
  dragRef?: (el: HTMLElement | null) => void;
  dragging?: boolean;
  style?: React.CSSProperties;
  dragProps?: Record<string, unknown>;
}) {
  const settings = useSettings();
  const isDone = !!goal.completedAt;
  const week = sumWeek(entries, weekStart(new Date(now)), { goalId: goal.id, nowMs: now });
  const total = sumAll(entries, { goalId: goal.id, nowMs: now });
  const series = useMemo(() => dailySeries(entries, todayKey(), 14, { goalId: goal.id, nowMs: now }), [entries, goal.id, now]);

  return (
    <div
      ref={dragRef}
      role="button"
      tabIndex={0}
      className={`goals-tile${dragging ? ' dragging' : ''}${isDone ? ' done' : ''}`}
      style={{ ...style, ['--goal' as string]: goal.color }}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onOpen();
      }}
      {...dragProps}
      aria-label={`Ziel ${goal.title} bearbeiten`}
    >
      <div className="goals-tile-top">
        <div className="goals-tile-icon">
          <GoalIconView icon={goal.icon} color={goal.color} size={18} />
        </div>
        {isDone && (
          <span className="goals-badge">
            <Icon name="check" size={11} strokeWidth={2.2} /> Abgeschlossen
          </span>
        )}
      </div>
      <div className="goals-tile-name">{goal.title}</div>
      <div className="goals-tile-num">
        <span>{formatHours(isDone ? total : week, settings.hourFormat)}</span>
        <small>{isDone ? 'insgesamt' : 'diese Woche'}</small>
      </div>
      <div className="goals-tile-foot">
        <Sparkline values={series} />
        <span className="goals-tile-total">
          {isDone ? `abgeschlossen am ${mediumDate(isoToKey(goal.completedAt!))}` : total > 0 ? `${formatHours(total, settings.hourFormat)} insgesamt` : 'noch keine Zeit'}
        </span>
      </div>
    </div>
  );
}

/** Mini-Liniendiagramm der letzten 14 Tage (SVG, Farbe = Ziel-Farbe über currentColor) */
function Sparkline({ values }: { values: number[] }) {
  const W = 120;
  const H = 28;
  const max = Math.max(...values);
  const empty = max <= 0;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, empty ? H - 2 : H - 2 - (v / max) * (H - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${W},${H} L0,${H} Z`;
  const last = pts[pts.length - 1];
  return (
    <svg className={`goals-spark${empty ? ' is-empty' : ''}`} viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      {!empty && <path d={area} fill="currentColor" opacity="0.12" />}
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {!empty && <circle cx={last[0]} cy={last[1]} r="2" fill="currentColor" />}
    </svg>
  );
}
