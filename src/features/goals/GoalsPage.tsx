// Ziele-Seite: Statistik, Tabs Aktiv/Abgeschlossen, Ordner mit sortierbaren Ziel-Kacheln.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Icon } from '../../components/Icon';
import { Floating, GoalIconView, MenuItem, Segmented } from '../../components/ui';
import { useEntries, useFolders, useGoals, useSettings } from '../../store/selectors';
import { useStore } from '../../store/store';
import { useUI } from '../../store/ui';
import { dailySeries, sumAll, sumWeek } from '../../lib/stats';
import { isoToKey, mediumDate, todayKey, weekStart } from '../../lib/date';
import { formatHours, hoursNumber, twoDigits } from '../../lib/format';
import { useNow } from '../../lib/hooks';
import type { Goal, GoalFolder, ID, TimeEntry } from '../../lib/types';
import { useGoalsUI } from './goalsUI';
import { CelebrationBanner } from './CelebrationBanner';
import { FolderTargetDialog } from './FolderTargetDialog';
import './goals.css';

const HOUR = 3_600_000;
/** Container-IDs für Drag & Drop: "c:<ordnerId>" bzw. "c:none" für "Ohne Ordner" */
const NONE = 'c:none';
const cid = (folderId: ID | null | undefined) => (folderId ? 'c:' + folderId : NONE);
const isContainer = (id: string) => id.startsWith('c:');

/** Stunden als Zahl mit Komma, z. B. 2.5 → "2,5" */
export const hoursLabel = (h: number) => String(Math.round(h * 10) / 10).replace('.', ',');

// Erst Treffer direkt unter dem Zeiger (Kachel vor Ordner-Fläche), sonst die nächste Kachel.
// So kann man auch in leere oder eingeklappte Ordner ziehen.
const collision: CollisionDetection = (args) => {
  const within = pointerWithin(args);
  const tiles = within.filter((c) => !isContainer(String(c.id)));
  if (tiles.length) return tiles;
  if (within.length) return within;
  return closestCenter(args);
};

export function GoalsPage() {
  const goals = useGoals();
  const folders = useFolders();
  const entries = useEntries();
  const settings = useSettings();
  const tab = useGoalsUI((s) => s.tab);
  const setTab = useGoalsUI((s) => s.setTab);
  const setPendingFolder = useGoalsUI((s) => s.setPendingFolder);
  const setRenameFolder = useGoalsUI((s) => s.setRenameFolder);
  const openGoalEditor = useUI((s) => s.openGoalEditor);
  const { reorderGoals, updateGoal, addFolder } = useStore.getState();
  // alle 30 s neu rechnen, damit ein laufender Timer in die Zahlen einfließt
  const now = useNow(30_000);

  const active = useMemo(() => goals.filter((g) => !g.completedAt), [goals]);
  const done = useMemo(() => goals.filter((g) => g.completedAt).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')), [goals]);
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);
  const totalGoalMs = useMemo(
    () =>
      sumAll(
        entries.filter((e) => e.goalId && goalById.has(e.goalId)),
        { nowMs: now },
      ),
    [entries, goalById, now],
  );

  // Aktive Ziele je Container (Ordner-Reihenfolge + "Ohne Ordner" am Ende).
  // Verweist ein Ziel auf einen gelöschten Ordner, landet es bei "Ohne Ordner".
  const base = useMemo(() => {
    const map: Record<string, ID[]> = {};
    for (const f of folders) map[cid(f.id)] = [];
    map[NONE] = [];
    for (const g of active) (map[cid(g.folderId)] ?? map[NONE]).push(g.id);
    return map;
  }, [folders, active]);
  const order = useMemo(() => [...folders.map((f) => cid(f.id)), NONE], [folders]);

  // Während des Ziehens eine lokale Kopie, damit Kacheln live zwischen Ordnern wandern
  const [drag, setDrag] = useState<Record<string, ID[]> | null>(null);
  const [activeId, setActiveId] = useState<ID | null>(null);
  /** Container unter dem Zeiger – wird beim Ziehen hervorgehoben */
  const [overC, setOverC] = useState<string | null>(null);
  const groups = drag ?? base;

  const findContainer = (id: string, map = groups) => (isContainer(id) ? (id in map ? id : null) : (Object.keys(map).find((k) => map[k].includes(id)) ?? null));
  const collapsed = (c: string) => !!folders.find((f) => cid(f.id) === c)?.collapsed;

  // Sensoren: Maus erst ab 5 px Bewegung ziehen (sonst wäre jeder Klick ein Drag),
  // Touch mit kurzer Verzögerung, damit man normal scrollen kann.
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const onDragStart = (e: DragStartEvent) => {
    setActiveId(String(e.active.id));
    setDrag(base);
  };

  const onDragOver = (e: DragOverEvent) => {
    if (!e.over || !drag) return setOverC(null);
    const id = String(e.active.id);
    const overId = String(e.over.id);
    const from = findContainer(id, drag);
    const to = findContainer(overId, drag);
    setOverC(to);
    // eingeklappte Ordner nicht live befüllen (Kachel würde verschwinden) – das macht onDragEnd
    if (!from || !to || from === to || collapsed(to)) return;
    const target = drag[to].filter((x) => x !== id);
    const at = isContainer(overId) ? target.length : Math.max(0, target.indexOf(overId));
    target.splice(at, 0, id);
    setDrag({
      ...drag,
      [from]: drag[from].filter((x) => x !== id),
      [to]: target,
    });
  };

  const onDragEnd = (e: DragEndEvent) => {
    const map = drag ?? base;
    setDrag(null);
    setActiveId(null);
    setOverC(null);
    if (!e.over) return;
    const id = String(e.active.id);
    const overId = String(e.over.id);
    const from = findContainer(id, map);
    const to = findContainer(overId, map);
    if (!from || !to) return;
    const next = { ...map };
    if (from === to) {
      const list = next[to];
      const a = list.indexOf(id);
      const b = isContainer(overId) ? list.length - 1 : list.indexOf(overId);
      if (a >= 0 && b >= 0 && a !== b) next[to] = arrayMove(list, a, b);
    } else {
      // nur bei eingeklappten Zielen: ans Ende des Ordners hängen
      next[from] = next[from].filter((x) => x !== id);
      next[to] = [...next[to], id];
    }
    // Ordner-Zugehörigkeit speichern, dann die Gesamt-Reihenfolge
    for (const c of order) {
      const folderId = c === NONE ? null : c.slice(2);
      for (const gid of next[c]) {
        const g = goalById.get(gid);
        if (g && (g.folderId ?? null) !== folderId && !(c === NONE && !folders.some((f) => f.id === g.folderId))) updateGoal(gid, { folderId });
      }
    }
    // abgeschlossene Ziele hinten anhängen, damit ihre Reihenfolge erhalten bleibt
    reorderGoals([...order.flatMap((c) => next[c]), ...done.map((g) => g.id)]);
  };

  const newGoal = (folderId: ID | null) => {
    setPendingFolder(folderId);
    openGoalEditor('new');
  };
  const newFolder = () => {
    const id = addFolder('Neuer Ordner');
    setTab('active');
    setRenameFolder(id);
  };

  // Ordner-Stundenziel-Dialog
  const [targetFolder, setTargetFolder] = useState<ID | null>(null);
  const hasFolders = folders.length > 0;
  const activeGoal = activeId ? goalById.get(activeId) : null;

  return (
    <div className="page goals-page">
      <CelebrationBanner />

      <header className="goals-head">
        <div>
          <h1 className="page-title">Ziele</h1>
          <p className="goals-subtitle">Gib deiner Zeit einen Sinn. Schaffe Raum für das, was als Nächstes kommt.</p>
        </div>
        <div className="goals-head-actions">
          <button type="button" className="btn btn-ghost goals-folder-btn" onClick={newFolder}>
            <Icon name="folder" size={14} /> Ordner
          </button>
          <button type="button" className="btn btn-primary goals-new-btn" onClick={() => newGoal(null)}>
            <Icon name="plus" size={14} strokeWidth={2} /> Neues Ziel
          </button>
        </div>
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
            Klicke auf ein Ziel, um es zu bearbeiten. Ziehe es, um die Reihenfolge zu ändern
            {hasFolders ? ' oder es in einen anderen Ordner zu legen' : ''}.
          </p>
          <DndContext
            sensors={sensors}
            collisionDetection={collision}
            onDragStart={onDragStart}
            onDragOver={onDragOver}
            onDragEnd={onDragEnd}
            onDragCancel={() => {
              setDrag(null);
              setActiveId(null);
              setOverC(null);
            }}
          >
            <div className="goals-folders">
              {folders.map((f, i) => (
                <FolderSection
                  key={f.id}
                  folder={f}
                  ids={groups[cid(f.id)] ?? []}
                  goalById={goalById}
                  entries={entries}
                  now={now}
                  isFirst={i === 0}
                  isLast={i === folders.length - 1}
                  folderIds={folders.map((x) => x.id)}
                  onNewGoal={() => newGoal(f.id)}
                  onTarget={() => setTargetFolder(f.id)}
                  highlight={!!activeId && hasFolders && overC === cid(f.id)}
                />
              ))}
              <FolderSection
                folder={null}
                showHead={hasFolders}
                ids={groups[NONE] ?? []}
                goalById={goalById}
                entries={entries}
                now={now}
                onNewGoal={() => newGoal(null)}
                highlight={!!activeId && hasFolders && overC === NONE}
              />
            </div>
            <DragOverlay dropAnimation={null}>
              {activeGoal ? <GoalTile goal={activeGoal} entries={entries} now={now} onOpen={() => {}} overlay /> : null}
            </DragOverlay>
          </DndContext>
        </>
      ) : (
        <>
          <p className="goals-hint">
            <Icon name="trophy" size={13} className="goals-hint-trophy" /> Sieh, wie weit du gekommen bist.
          </p>
          {done.length === 0 ? (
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

      {targetFolder && <FolderTargetDialog folderId={targetFolder} onClose={() => setTargetFolder(null)} />}
    </div>
  );
}

interface SectionProps {
  /** null = "Ohne Ordner" */
  folder: GoalFolder | null;
  showHead?: boolean;
  ids: ID[];
  goalById: Map<ID, Goal>;
  entries: TimeEntry[];
  now: number;
  isFirst?: boolean;
  isLast?: boolean;
  folderIds?: ID[];
  onNewGoal: () => void;
  onTarget?: () => void;
  highlight: boolean;
}

function FolderSection({
  folder,
  showHead = true,
  ids,
  goalById,
  entries,
  now,
  isFirst,
  isLast,
  folderIds = [],
  onNewGoal,
  onTarget,
  highlight,
}: SectionProps) {
  const settings = useSettings();
  const openGoalEditor = useUI((s) => s.openGoalEditor);
  const { setNodeRef } = useDroppable({ id: cid(folder?.id) });
  const isCollapsed = !!folder?.collapsed;

  // Wochenstunden aller Ziele des Ordners (auch abgeschlossene – die Zeit wurde ja investiert)
  const weekMs = useMemo(() => {
    if (!folder) return 0;
    const ws = weekStart(new Date(now));
    let sum = 0;
    for (const g of goalById.values()) if (g.folderId === folder.id) sum += sumWeek(entries, ws, { goalId: g.id, nowMs: now });
    return sum;
  }, [folder, goalById, entries, now]);

  const goalsHere = ids.map((id) => goalById.get(id)).filter((g): g is Goal => !!g);

  return (
    <section ref={setNodeRef} className={`goals-folder${highlight ? ' is-over' : ''}${folder ? '' : ' is-none'}${showHead ? '' : ' no-head'}`}>
      {showHead &&
        (folder ? (
          <FolderHead
            folder={folder}
            count={goalsHere.length}
            weekMs={weekMs}
            hourFormat={settings.hourFormat}
            isFirst={!!isFirst}
            isLast={!!isLast}
            folderIds={folderIds}
            onTarget={onTarget!}
          />
        ) : (
          <div className="goals-folder-head">
            <span className="goals-folder-icon is-none">
              <Icon name="folder" size={15} />
            </span>
            <span className="goals-folder-name-static">Ohne Ordner</span>
            <span className="goals-folder-count">{goalsHere.length}</span>
          </div>
        ))}
      {!isCollapsed && (
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          <div className="goals-grid">
            {goalsHere.map((g) => (
              <SortableTile key={g.id} goal={g} entries={entries} now={now} onOpen={() => openGoalEditor(g.id)} />
            ))}
            <button type="button" className="goals-tile goals-tile-new" onClick={onNewGoal}>
              <Icon name="plus" size={18} />
              <span>{folder ? `Neues Ziel in „${folder.name}“` : 'Neues Ziel'}</span>
            </button>
          </div>
        </SortableContext>
      )}
    </section>
  );
}

function FolderHead({
  folder,
  count,
  weekMs,
  hourFormat,
  isFirst,
  isLast,
  folderIds,
  onTarget,
}: {
  folder: GoalFolder;
  count: number;
  weekMs: number;
  hourFormat: 'decimal' | 'hm';
  isFirst: boolean;
  isLast: boolean;
  folderIds: ID[];
  onTarget: () => void;
}) {
  const { updateFolder, deleteFolder, reorderFolders } = useStore.getState();
  const showToast = useUI((s) => s.showToast);
  const renameId = useGoalsUI((s) => s.renameFolderId);
  const setRenameFolder = useGoalsUI((s) => s.setRenameFolder);
  const editing = renameId === folder.id;
  const [name, setName] = useState(folder.name);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editing) return;
    setName(folder.name);
    // nach dem Rendern fokussieren und markieren, damit man direkt lostippen kann
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  const commit = () => {
    const n = name.trim();
    if (n && n !== folder.name) updateFolder(folder.id, { name: n });
    setRenameFolder(null);
  };
  const move = (dir: -1 | 1) => {
    const ids = [...folderIds];
    const i = ids.indexOf(folder.id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    reorderFolders(ids);
  };
  const act = (fn: () => void) => () => {
    setMenu(null);
    fn();
  };

  const hasTarget = folder.showTarget && !!folder.weeklyTargetHours;
  const target = folder.weeklyTargetHours ?? 0;
  const reached = hasTarget && weekMs >= target * HOUR;

  return (
    <div className="goals-folder-head">
      <button
        type="button"
        className="icon-btn goals-folder-chev"
        aria-label={folder.collapsed ? 'Ordner aufklappen' : 'Ordner einklappen'}
        aria-expanded={!folder.collapsed}
        onClick={() => updateFolder(folder.id, { collapsed: !folder.collapsed })}
      >
        <Icon name={folder.collapsed ? 'chevronRight' : 'chevronDown'} size={14} />
      </button>
      <span className="goals-folder-icon">
        <Icon name="folder" size={15} />
      </span>
      {editing ? (
        <input
          ref={inputRef}
          className="goals-folder-input"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') {
              e.stopPropagation();
              setRenameFolder(null);
            }
          }}
          aria-label="Ordnername"
        />
      ) : (
        <span className="goals-folder-name" title="Doppelklick zum Umbenennen" onDoubleClick={() => setRenameFolder(folder.id)}>
          {folder.name}
        </span>
      )}
      <span className="goals-folder-count">{count}</span>

      <span className="goals-folder-meta">
        {hasTarget ? (
          <span className={`goals-folder-target${reached ? ' reached' : ''}`} title="Stunden diese Woche / Wochenziel">
            <span className="goals-folder-bar">
              <span
                style={{
                  width: `${Math.min(100, (weekMs / (target * HOUR)) * 100)}%`,
                }}
              />
            </span>
            <span className="goals-folder-target-num">
              {hoursNumber(weekMs)} / {hoursLabel(target)}h
            </span>
            {reached && <Icon name="check" size={12} strokeWidth={2.2} />}
          </span>
        ) : (
          <span className="goals-folder-week">{formatHours(weekMs, hourFormat)} diese Woche</span>
        )}
      </span>

      <button
        type="button"
        className={`icon-btn goals-folder-more${menu ? ' active' : ''}`}
        aria-label="Ordner-Optionen"
        onClick={(e) => setMenu(menu ? null : e.currentTarget)}
      >
        <Icon name="more" size={15} />
      </button>
      <Floating anchor={menu} open={!!menu} onClose={() => setMenu(null)} placement="bottom-end" width={210}>
        <div className="menu">
          <MenuItem onClick={act(() => setRenameFolder(folder.id))}>
            <Icon name="pencil" size={14} /> Umbenennen
          </MenuItem>
          <MenuItem onClick={act(onTarget)}>
            <Icon name="target" size={14} /> Stundenziel …
          </MenuItem>
          {!isFirst && (
            <MenuItem onClick={act(() => move(-1))}>
              <Icon name="chevronUp" size={14} /> Nach oben
            </MenuItem>
          )}
          {!isLast && (
            <MenuItem onClick={act(() => move(1))}>
              <Icon name="chevronDown" size={14} /> Nach unten
            </MenuItem>
          )}
          <div className="menu-sep" />
          <MenuItem
            danger
            onClick={act(() => {
              deleteFolder(folder.id);
              showToast(`Ordner „${folder.name}“ gelöscht – Ziele bleiben erhalten`, { undo: true });
            })}
          >
            <Icon name="trash" size={14} /> Ordner löschen
          </MenuItem>
        </div>
      </Floating>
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
      placeholder={isDragging}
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
  placeholder,
  overlay,
  style,
  dragProps,
}: TileProps & {
  dragRef?: (el: HTMLElement | null) => void;
  /** Platzhalter an der Ursprungsstelle, während die Kachel gezogen wird */
  placeholder?: boolean;
  /** Kopie unter dem Mauszeiger (DragOverlay) */
  overlay?: boolean;
  style?: React.CSSProperties;
  dragProps?: Record<string, unknown>;
}) {
  const settings = useSettings();
  const isDone = !!goal.completedAt;
  const week = sumWeek(entries, weekStart(new Date(now)), {
    goalId: goal.id,
    nowMs: now,
  });
  const total = sumAll(entries, { goalId: goal.id, nowMs: now });
  const series = useMemo(() => dailySeries(entries, todayKey(), 14, { goalId: goal.id, nowMs: now }), [entries, goal.id, now]);
  // Wochenziel nur bei aktiven Zielen und wenn ausdrücklich eingeschaltet
  const target = !isDone && goal.showTarget && goal.weeklyTargetHours ? goal.weeklyTargetHours : 0;
  const reached = target > 0 && week >= target * HOUR;

  return (
    <div
      ref={dragRef}
      role="button"
      tabIndex={0}
      className={`goals-tile${placeholder ? ' placeholder' : ''}${overlay ? ' dragging' : ''}${isDone ? ' done' : ''}`}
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
        {reached && (
          <span className="goals-badge" title="Wochenziel erreicht">
            <Icon name="check" size={11} strokeWidth={2.2} /> Wochenziel
          </span>
        )}
      </div>
      <div className="goals-tile-name">{goal.title}</div>
      <div className="goals-tile-num">
        {target ? (
          <span>
            {hoursNumber(week)}
            <em> / {hoursLabel(target)}h</em>
          </span>
        ) : (
          <span>{formatHours(isDone ? total : week, settings.hourFormat)}</span>
        )}
        <small>{isDone ? 'insgesamt' : 'diese Woche'}</small>
      </div>
      {target > 0 && (
        <div className="goals-tile-bar" aria-hidden="true">
          <span
            style={{
              width: `${Math.min(100, (week / (target * HOUR)) * 100)}%`,
            }}
          />
        </div>
      )}
      <div className="goals-tile-foot">
        <Sparkline values={series} />
        <span className="goals-tile-total">
          {isDone
            ? `abgeschlossen am ${mediumDate(isoToKey(goal.completedAt!))}`
            : total > 0
              ? `${formatHours(total, settings.hourFormat)} insgesamt`
              : 'noch keine Zeit'}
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
