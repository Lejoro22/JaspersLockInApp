// Wochenrückblick: Kennzahlen, Diagramme mit Tooltips, Ziel-Fortschritt (Soll/Ist) und
// eine Tabelle der Aufgaben. Reine Divs, keine Chart-Library.
import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useEntries, useFolders, useGoals, useSettings, useTasks } from '../../store/selectors';
import { Empty, GoalDot, Segmented } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { addDaysKey, diffDays, fmt, isoToKey, todayKey, weekDays, weekRangeLabel, weekStart } from '../../lib/date';
import { formatHours, percent } from '../../lib/format';
import { byTask, goalSplit, goalStreak, longestSessionMs, sumDay, sumWeek } from '../../lib/stats';
import { useNow } from '../../lib/hooks';
import type { DateKey, Goal, GoalFolder, ID, Settings } from '../../lib/types';
import { ChartTip, TipRow, alignFor } from './ChartTip';
import './review.css';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const WEEKS_BACK = 8;
const TASK_LIMIT = 10;
const MODE_KEY = 'rv-day-mode';
/** Farbe für Zeit auf gelöschten/unbekannten Zielen */
const UNKNOWN = 'var(--ink-4)';

type HF = Settings['hourFormat'];
type DayMode = 'total' | 'goals';
interface Seg {
  id: ID;
  title: string;
  color: string;
  ms: number;
}

/** Tagesdurchschnitt: unter einer Stunde in Minuten ("55m"), sonst Stunden ("1,2h") */
function formatAvg(ms: number, mode: HF) {
  if (ms > 0 && ms < HOUR && ms >= MINUTE) return `${Math.round(ms / MINUTE)}m`;
  return formatHours(ms, mode);
}

/** Map goalId→ms in Segmente in Ziel-Reihenfolge umwandeln (unbekannte Ziele ans Ende) */
function toSegs(split: Map<ID, number>, goals: Goal[]): Seg[] {
  const known = goals
    .filter((g) => split.has(g.id))
    .map((g) => ({
      id: g.id,
      title: g.title,
      color: g.color,
      ms: split.get(g.id)!,
    }));
  const rest = [...split].filter(([id]) => !goals.some((g) => g.id === id)).reduce((a, [, ms]) => a + ms, 0);
  return rest > 0 ? [...known, { id: '_', title: 'Gelöschtes Ziel', color: UNKNOWN, ms: rest }] : known;
}

// Ansicht "Gesamt | Nach Ziel" merken – reine Komfort-Einstellung, darf fehlschlagen
function readMode(): DayMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'total' ? 'total' : 'goals';
  } catch {
    return 'goals';
  }
}
function writeMode(m: DayMode) {
  try {
    localStorage.setItem(MODE_KEY, m);
  } catch {
    /* privat/gesperrt – egal */
  }
}

export function ReviewPage() {
  const settings = useSettings();
  const entries = useEntries();
  const goals = useGoals();
  const folders = useFolders();
  const tasks = useTasks();
  const nowMs = useNow(60_000);
  const today = todayKey();
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState<DateKey>(thisWeek);
  const [mode, setModeState] = useState<DayMode>(readMode);
  const setMode = (m: DayMode) => {
    setModeState(m);
    writeMode(m);
  };
  const days = weekDays(week);
  const weekEnd = addDaysKey(week, 7);
  const hf = settings.hourFormat;

  const goalMs = sumWeek(entries, week, { goalOnly: true, nowMs });
  const otherMs = sumWeek(entries, week, { otherOnly: true, nowMs });
  const totalMs = goalMs + otherMs;
  const targetMs = settings.weeklyGoalHours * HOUR;

  // Vergangene Tage der Woche: aktuelle Woche bis inkl. heute, vergangene Wochen 7, zukünftige 0
  const elapsedDays = week > thisWeek ? 0 : week === thisWeek ? diffDays(today, week) + 1 : 7;
  const avgMs = elapsedDays ? goalMs / elapsedDays : 0;
  const goalShare = percent(goalMs, totalMs);

  const perDay = days.map((d) => ({
    day: d,
    ms: sumDay(entries, d, { goalOnly: true, nowMs }),
    other: sumDay(entries, d, { otherOnly: true, nowMs }),
    segs: toSegs(goalSplit(entries, d, addDaysKey(d, 1), nowMs), goals),
  }));
  const weekSplit = useMemo(() => goalSplit(entries, week, weekEnd, nowMs), [entries, week, weekEnd, nowMs]);

  // Letzte Wochen: 8 Wochen bis zur gewählten Woche
  const weeks = Array.from({ length: WEEKS_BACK }, (_, i) => {
    const ws = addDaysKey(week, (i - WEEKS_BACK + 1) * 7);
    return { week: ws, ms: sumWeek(entries, ws, { goalOnly: true, nowMs }) };
  });
  // Durchschnitt erst ab der ersten Woche mit erfasster Zeit, damit leere Anfangswochen nicht runterziehen
  const firstIdx = weeks.findIndex((w) => w.ms > 0);
  // zukünftige Wochen zählen nicht mit
  const countedWeeks = firstIdx === -1 ? [] : weeks.slice(firstIdx).filter((w) => w.week <= thisWeek);
  const weeklyAvg = countedWeeks.length ? countedWeeks.reduce((a, w) => a + w.ms, 0) / countedWeeks.length : 0;
  const avgLabel = `Durchschnitt über ${countedWeeks.length} ${countedWeeks.length === 1 ? 'Woche' : 'Wochen'}`;

  const empty = totalMs === 0;
  const weeksSection = (
    <Section
      title="Ziel-Stunden · letzte Wochen"
      wide
      right={
        countedWeeks.length > 0 && (
          <span className="rv-avg">
            <span>
              <i className="rv-line-sw" aria-hidden />
              {avgLabel} <strong className="tabular">{formatHours(weeklyAvg, hf)}</strong> /Woche
            </span>
            {targetMs > 0 && (
              <span>
                <i className="rv-line-sw goal" aria-hidden />
                Wochenziel <strong className="tabular">{settings.weeklyGoalHours}h</strong>
              </span>
            )}
          </span>
        )
      }
    >
      <WeekColumns data={weeks} selected={week} thisWeek={thisWeek} avg={weeklyAvg} avgLabel={avgLabel} target={targetMs} hf={hf} />
    </Section>
  );
  const targets = <TargetsCard goals={goals} folders={folders} split={weekSplit} hf={hf} />;

  return (
    <div className="page rv-page">
      <header className="rv-head">
        <div>
          <h1 className="page-title">Wochenrückblick</h1>
          <p className="rv-sub">Wie viel deiner Woche deine Ziele vorangebracht hat.</p>
        </div>
        <div className="rv-nav">
          <button className="icon-btn" onClick={() => setWeek(addDaysKey(week, -7))} aria-label="Vorherige Woche">
            <Icon name="chevronLeft" size={16} />
          </button>
          <span className="rv-range tabular">{weekRangeLabel(week)}</span>
          <button className="icon-btn" onClick={() => setWeek(addDaysKey(week, 7))} aria-label="Nächste Woche">
            <Icon name="chevronRight" size={16} />
          </button>
          <button className="btn" disabled={week === thisWeek} onClick={() => setWeek(thisWeek)}>
            Diese Woche
          </button>
        </div>
      </header>

      <div className="rv-kpis">
        <Kpi label="Ziel-Stunden">
          <div className="rv-kpi-value">
            <span className="rv-gold tabular">{formatHours(goalMs, hf)}</span>
            <span className="rv-kpi-unit"> / {settings.weeklyGoalHours}h</span>
          </div>
          <div className="rv-kpi-sub">{percent(goalMs, targetMs)} % des Ziels</div>
        </Kpi>
        <Kpi label="Tagesdurchschnitt">
          <div className="rv-kpi-value tabular">{formatAvg(avgMs, hf)}</div>
          <div className="rv-kpi-sub">
            {elapsedDays === 0
              ? 'Woche hat noch nicht begonnen'
              : `Ziel-Zeit pro Tag · ${elapsedDays} ${elapsedDays === 1 ? 'Tag' : 'Tage'}`}
          </div>
        </Kpi>
        <Kpi label="Ziel-Arbeit und Sonstiges">
          <div className="rv-kpi-value tabular">{empty ? '–' : `${goalShare} %`}</div>
          <div className="rv-kpi-sub">{empty ? 'Noch keine Zeit erfasst' : `Ziel-Arbeit · ${100 - goalShare} % Sonstiges`}</div>
        </Kpi>
      </div>

      {empty ? (
        <section className="panel rv-empty">
          <Empty icon="clock" title="Keine erfasste Zeit in dieser Woche">
            Starte einen Timer auf einer Aufgabe oder erfasse Arbeit nachträglich im{' '}
            <Link to="/calendar" className="rv-link">
              Kalender
            </Link>
            .
          </Empty>
        </section>
      ) : null}
      {empty && countedWeeks.length > 0 && <div className="rv-grid rv-after-empty">{weeksSection}</div>}
      {!empty && (
        <div className="rv-grid">
          {/* Zwei unabhängige Spalten statt Zeilenraster – so entstehen keine leeren, gestreckten Karten */}
          <div className="rv-stackcol">
            <Section
              title="Ziel-Stunden · pro Tag"
              right={
                <Segmented
                  size="sm"
                  value={mode}
                  onChange={setMode}
                  options={[
                    { value: 'total', label: 'Gesamt' },
                    { value: 'goals', label: 'Nach Ziel' },
                  ]}
                />
              }
            >
              <DayColumns data={perDay} today={today} avg={avgMs} mode={mode} hf={hf} />
            </Section>

            {targets}
          </div>

          {/* Ziel-Arbeit/Sonstiges als Fußzeile der Ziel-Karte: gleiche Frage ("wohin ging die Zeit?"), spart eine halbleere Karte */}
          <div className="rv-stackcol">
            <Section title="Stunden nach Ziel">
              <GoalHours goals={goals} folders={folders} split={weekSplit} hf={hf} />
              <div className="rv-split">
                <div className="section-title rv-split-title">Ziel-Arbeit und Sonstiges</div>
                <div className="rv-stack" role="img" aria-label={`${goalShare} % Ziel-Arbeit, ${100 - goalShare} % Sonstiges`}>
                  {goalMs > 0 && <span className="rv-stack-goal" style={{ flexGrow: goalMs }} />}
                  {otherMs > 0 && <span className="rv-stack-other" style={{ flexGrow: otherMs }} />}
                </div>
                <div className="rv-legend">
                  <span>
                    <i className="rv-sw rv-sw-goal" /> Ziel-Arbeit <strong className="tabular">{formatHours(goalMs, hf)}</strong>
                    <em>{goalShare} %</em>
                  </span>
                  <span>
                    <i className="rv-sw rv-sw-other" /> Sonstiges <strong className="tabular">{formatHours(otherMs, hf)}</strong>
                    <em>{100 - goalShare} %</em>
                  </span>
                </div>
              </div>
            </Section>
          </div>

          {weeksSection}

          <DoneCard
            key={week}
            week={week}
            today={today}
            perDay={perDay}
            entries={entries}
            tasks={tasks}
            goals={goals}
            nowMs={nowMs}
            hf={hf}
          />
        </div>
      )}
      {/* Leere aktuelle Woche: Soll/Ist trotzdem zeigen, damit man sieht, was noch offen ist */}
      {empty && week === thisWeek && hasTargets(goals, folders) && (
        <div className="rv-grid rv-after-empty">
          <TargetsCard goals={goals} folders={folders} split={weekSplit} hf={hf} wide />
        </div>
      )}
    </div>
  );
}

function Kpi({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="panel rv-kpi">
      <div className="section-title rv-kpi-label">{label}</div>
      {children}
    </div>
  );
}

function Section({ title, right, wide, children }: { title: string; right?: ReactNode; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`panel rv-section${wide ? ' rv-wide' : ''}`}>
      <div className="rv-section-head">
        <h2 className="section-title">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

/** Gestrichelte Referenzlinie quer über die Säulen (Durchschnitt bzw. Wochenziel) */
function RefLine({ value, max, kind, label }: { value: number; max: number; kind: 'avg' | 'goal'; label: string }) {
  if (value <= 0 || value > max) return null;
  return (
    <span className={`rv-ref rv-ref-${kind}`} style={{ '--y': value / max } as CSSProperties} aria-hidden>
      <span className="rv-ref-label tabular">{label}</span>
    </span>
  );
}

/** Säulen Mo–So: Höhe relativ zum größten Tag; gestapelt nach Ziel-Farbe oder gesamt in Gold */
function DayColumns({
  data,
  today,
  avg,
  mode,
  hf,
}: {
  data: { day: DateKey; ms: number; other: number; segs: Seg[] }[];
  today: DateKey;
  avg: number;
  mode: DayMode;
  hf: HF;
}) {
  const max = Math.max(...data.map((d) => d.ms), avg, 1);
  return (
    <div className="rv-cols">
      <RefLine value={avg} max={max} kind="avg" label={`Ø ${formatAvg(avg, hf)}`} />
      {data.map(({ day, ms, other, segs }, i) => (
        <ChartTip
          key={day}
          align={alignFor(i, data.length)}
          style={{ '--hf': ms / max } as CSSProperties}
          className={`rv-col${day === today ? ' today' : ''}`}
          label={`${fmt(day, 'EEEE, d. MMMM')}: ${formatHours(ms, hf)} Ziel-Stunden`}
          content={
            <>
              <div className="rv-tip-title">{fmt(day, 'EEEE, d. MMMM')}</div>
              <TipRow label="Ziel-Stunden" value={formatHours(ms, hf)} strong />
              {segs.map((s) => (
                <TipRow key={s.id} label={s.title} value={formatHours(s.ms, hf)} dot={s.color} />
              ))}
              <TipRow label="Sonstiges" value={formatHours(other, hf)} />
            </>
          }
        >
          <Plot ms={ms} max={max} hf={hf} segs={mode === 'goals' ? segs : undefined} />
          <span className="rv-col-label">{fmt(day, 'EEEEEE')}</span>
        </ChartTip>
      ))}
    </div>
  );
}

function WeekColumns({
  data,
  selected,
  thisWeek,
  avg,
  avgLabel,
  target,
  hf,
}: {
  data: { week: DateKey; ms: number }[];
  selected: DateKey;
  thisWeek: DateKey;
  avg: number;
  avgLabel: string;
  target: number;
  hf: HF;
}) {
  const dataMax = Math.max(...data.map((d) => d.ms), avg, 1);
  // Wochenziel nur in die Skala nehmen, wenn es die Säulen nicht zu Strichen schrumpft
  const showTarget = target > 0 && target <= dataMax * 2;
  const max = showTarget ? Math.max(dataMax, target) : dataMax;
  return (
    <div className="rv-cols rv-cols-weeks">
      <RefLine value={avg} max={max} kind="avg" label={formatHours(avg, hf)} />
      {showTarget && <RefLine value={target} max={max} kind="goal" label={`Ziel ${formatHours(target, hf)}`} />}
      {data.map(({ week, ms }, i) => {
        const current = week === thisWeek;
        const range = `${weekRangeLabel(week)} ${fmt(addDaysKey(week, 6), 'yyyy')}`;
        return (
          <ChartTip
            key={week}
            align={alignFor(i, data.length)}
            style={{ '--hf': ms / max } as CSSProperties}
            className={`rv-col${week === selected ? ' selected' : ''}${current ? ' today' : ''}`}
            label={`${range}: ${formatHours(ms, hf)}`}
            content={
              <>
                <div className="rv-tip-title">
                  {range}
                  {current && <span className="rv-tip-badge">Bisher</span>}
                </div>
                <TipRow label="Ziel-Stunden" value={formatHours(ms, hf)} strong />
                {target > 0 && <TipRow label="vom Wochenziel" value={`${percent(ms, target)} %`} />}
                {avg > 0 && <TipRow label={avgLabel} value={formatHours(avg, hf)} />}
              </>
            }
          >
            <Plot ms={ms} max={max} hf={hf} />
            <span className="rv-col-label">{current ? 'Bisher' : fmt(week, 'd.M.')}</span>
          </ChartTip>
        );
      })}
    </div>
  );
}

/** Eine Säule: Wert schwebt direkt über dem Balken; leere Tage zeigen nur eine feine Grundlinie */
function Plot({ ms, max, hf, segs }: { ms: number; max: number; hf: HF; segs?: Seg[] }) {
  const h = ms > 0 ? Math.max(3, (ms / max) * 100) : 0;
  const stacked = segs && segs.length > 0 && ms > 0;
  return (
    <span className="rv-plot" style={{ '--h': `${h}%` } as CSSProperties}>
      {ms > 0 && <span className="rv-col-val tabular">{formatHours(ms, hf)}</span>}
      <span className={`rv-col-bar${ms > 0 ? '' : ' zero'}${stacked ? ' stacked' : ''}`}>
        {stacked && segs.map((s) => <span key={s.id} style={{ flexGrow: s.ms, background: s.color }} />)}
      </span>
    </span>
  );
}

/** Stunden je Ziel; mit Ordnern gruppiert und Ordner-Summenzeile */
function GoalHours({ goals, folders, split, hf }: { goals: Goal[]; folders: GoalFolder[]; split: Map<ID, number>; hf: HF }) {
  const rows = toSegs(split, goals).sort((a, b) => b.ms - a.ms);
  if (rows.length === 0) return <p className="meta rv-none">Diese Woche keine Zeit auf Ziele erfasst.</p>;
  const folderOf = new Map(goals.map((g) => [g.id, g.folderId ?? null]));
  const groups = folders
    .map((f) => ({
      folder: f,
      rows: rows.filter((r) => folderOf.get(r.id) === f.id),
    }))
    .filter((g) => g.rows.length > 0)
    .map((g) => ({ ...g, ms: g.rows.reduce((a, r) => a + r.ms, 0) }))
    .sort((a, b) => b.ms - a.ms);
  const loose = rows.filter((r) => !groups.some((g) => g.folder.id === folderOf.get(r.id)));
  // Ohne Ordner: flache Liste wie bisher
  const max = Math.max(...rows.map((r) => r.ms), ...groups.map((g) => g.ms));
  const line = (r: Seg, indent: boolean) => (
    <li key={r.id} className={`rv-goal${indent ? ' indent' : ''}`}>
      <GoalDot color={r.color} />
      <span className="rv-goal-name">{r.title}</span>
      <span className="rv-goal-track">
        <span style={{ width: `${(r.ms / max) * 100}%`, background: r.color }} />
      </span>
      <span className="rv-goal-val tabular">{formatHours(r.ms, hf)}</span>
    </li>
  );
  return (
    <ul className="rv-goals">
      {groups.map((g) => (
        <li key={g.folder.id} className="rv-folder-group">
          <div className="rv-goal rv-folder">
            <Icon name="folder" size={13} />
            <span className="rv-goal-name">{g.folder.name}</span>
            <span className="rv-goal-track">
              <span style={{ width: `${(g.ms / max) * 100}%` }} />
            </span>
            <span className="rv-goal-val tabular">{formatHours(g.ms, hf)}</span>
          </div>
          <ul className="rv-goals">{g.rows.map((r) => line(r, true))}</ul>
        </li>
      ))}
      {groups.length > 0 && loose.length > 0 && <li className="rv-loose-head section-title">Ohne Ordner</li>}
      {loose.map((r) => line(r, false))}
    </ul>
  );
}

const hasGoalTarget = (g: Goal) => !!g.showTarget && !!g.weeklyTargetHours && g.weeklyTargetHours > 0;
const hasFolderTarget = (f: GoalFolder) => f.showTarget && !!f.weeklyTargetHours && f.weeklyTargetHours > 0;
const hasTargets = (goals: Goal[], folders: GoalFolder[]) =>
  goals.some((g) => !g.completedAt && hasGoalTarget(g)) || folders.some(hasFolderTarget);

/** Soll/Ist je Ziel und Ordner (nur wo ein Stundenziel eingeschaltet ist) */
function TargetsCard({
  goals,
  folders,
  split,
  hf,
  wide,
}: {
  goals: Goal[];
  folders: GoalFolder[];
  split: Map<ID, number>;
  hf: HF;
  wide?: boolean;
}) {
  // Erledigte Ziele nur, wenn diese Woche noch Zeit drauf lief
  const tGoals = goals.filter((g) => hasGoalTarget(g) && (!g.completedAt || (split.get(g.id) ?? 0) > 0));
  const blocks = folders
    .map((f) => {
      const members = goals.filter((g) => g.folderId === f.id);
      const ms = members.reduce((a, g) => a + (split.get(g.id) ?? 0), 0);
      return {
        folder: f,
        ms,
        own: hasFolderTarget(f),
        goals: tGoals.filter((g) => g.folderId === f.id),
      };
    })
    .filter((b) => b.own || b.goals.length > 0);
  const loose = tGoals.filter((g) => !blocks.some((b) => b.folder.id === g.folderId));
  const reached =
    blocks.filter((b) => b.own && b.ms >= b.folder.weeklyTargetHours! * HOUR).length +
    tGoals.filter((g) => (split.get(g.id) ?? 0) >= g.weeklyTargetHours! * HOUR).length;
  const total = blocks.filter((b) => b.own).length + tGoals.length;

  return (
    <Section
      title="Ziel-Fortschritt"
      wide={wide}
      right={
        total > 0 && (
          <span className="rv-avg">
            <span>
              <strong className="tabular">{reached}</strong> von {total} erreicht
            </span>
          </span>
        )
      }
    >
      {total === 0 ? (
        <p className="meta rv-none">Lege in einem Ziel ein Wochenziel in Stunden fest, um hier deinen Fortschritt zu sehen.</p>
      ) : (
        <ul className="rv-targets">
          {blocks.map((b) => (
            <li key={b.folder.id}>
              {b.own ? (
                <TargetRow
                  icon={<Icon name="folder" size={13} />}
                  name={b.folder.name}
                  ms={b.ms}
                  hours={b.folder.weeklyTargetHours!}
                  color="var(--accent)"
                  hf={hf}
                  folder
                />
              ) : (
                <div className="rv-target-head">
                  <Icon name="folder" size={13} /> {b.folder.name}
                </div>
              )}
              {b.goals.length > 0 && (
                <ul className="rv-targets indent">
                  {b.goals.map((g) => (
                    <li key={g.id}>
                      <TargetRow
                        icon={<GoalDot color={g.color} />}
                        name={g.title}
                        ms={split.get(g.id) ?? 0}
                        hours={g.weeklyTargetHours!}
                        color={g.color}
                        hf={hf}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
          {loose.map((g) => (
            <li key={g.id}>
              <TargetRow
                icon={<GoalDot color={g.color} />}
                name={g.title}
                ms={split.get(g.id) ?? 0}
                hours={g.weeklyTargetHours!}
                color={g.color}
                hf={hf}
              />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function TargetRow({
  icon,
  name,
  ms,
  hours,
  color,
  hf,
  folder,
}: {
  icon: ReactNode;
  name: string;
  ms: number;
  hours: number;
  color: string;
  hf: HF;
  folder?: boolean;
}) {
  const pct = percent(ms, hours * HOUR);
  const done = pct >= 100;
  return (
    <div className={`rv-target${folder ? ' folder' : ''}${done ? ' done' : ''}`}>
      <span className="rv-target-icon">{icon}</span>
      <span className="rv-goal-name">{name}</span>
      <span
        className="rv-goal-track"
        role="progressbar"
        aria-valuenow={Math.min(pct, 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={name}
      >
        <span style={{ width: `${Math.min(100, pct)}%`, background: color }} />
      </span>
      <span className="rv-target-val tabular">
        {formatHours(ms, hf)} <em>/ {String(hours).replace('.', ',')}h</em>
      </span>
      <span className="rv-target-pct tabular">{done ? <Icon name="check" size={13} /> : `${pct} %`}</span>
    </div>
  );
}

/** "Was du gemacht hast": Kennzahlen + Aufgaben der Woche nach erfasster Zeit */
function DoneCard({
  week,
  today,
  perDay,
  entries,
  tasks,
  goals,
  nowMs,
  hf,
}: {
  week: DateKey;
  today: DateKey;
  perDay: { day: DateKey; ms: number }[];
  entries: ReturnType<typeof useEntries>;
  tasks: ReturnType<typeof useTasks>;
  goals: Goal[];
  nowMs: number;
  hf: HF;
}) {
  const [all, setAll] = useState(false);
  const end = addDaysKey(week, 7);
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const goalById = new Map(goals.map((g) => [g.id, g]));
  // Gelöschte Aufgaben fallen raus – ihre Zeit bleibt in den Summen oben erhalten
  const rows = byTask(entries, week, end, nowMs).flatMap((r) => {
    const task = taskById.get(r.taskId);
    return task ? [{ task, ms: r.ms }] : [];
  });
  const doneCount = tasks.filter((t) => t.doneAt && isoToKey(t.doneAt) >= week && isoToKey(t.doneAt) < end).length;
  const longest = longestSessionMs(entries, week, end, nowMs);
  const best = perDay.reduce((a, d) => (d.ms > a.ms ? d : a), perDay[0]);
  const streak = goalStreak(entries, today, nowMs);
  const shown = all ? rows : rows.slice(0, TASK_LIMIT);

  return (
    <Section title="Was du gemacht hast" wide>
      <div className="rv-facts">
        <Fact label="Erledigt" value={String(doneCount)} sub={doneCount === 1 ? 'Aufgabe' : 'Aufgaben'} />
        <Fact label="Längste Session" value={longest ? formatHours(longest, hf) : '–'} />
        <Fact
          label="Produktivster Tag"
          value={best.ms ? fmt(best.day, 'EEEE') : '–'}
          sub={best.ms ? formatHours(best.ms, hf) : undefined}
        />
        <Fact label="Serie" value={String(streak)} sub={streak === 1 ? 'Tag in Folge' : 'Tage in Folge'} accent={streak > 0} />
      </div>
      {rows.length === 0 ? (
        <p className="meta rv-none">Diese Woche noch keine Zeit auf Aufgaben erfasst.</p>
      ) : (
        <>
          <table className="rv-table">
            <thead>
              <tr>
                <th>Aufgabe</th>
                <th className="rv-hide-sm">Ziel</th>
                <th className="num">Zeit</th>
                <th className="chk">
                  <span className="sr-only">Erledigt</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ task, ms }) => {
                const goal = task.goalId ? goalById.get(task.goalId) : undefined;
                return (
                  <tr key={task.id} className={task.doneAt ? 'done' : ''}>
                    <td className="rv-task">
                      <GoalDot color={goal?.color ?? null} />
                      <span>{task.title}</span>
                    </td>
                    <td className="rv-hide-sm">
                      <span className="chip">{goal ? goal.title : 'Sonstiges'}</span>
                    </td>
                    <td className="num tabular">{formatHours(ms, hf)}</td>
                    <td className="chk">{task.doneAt && <Icon name="check" size={13} aria-label="Erledigt" />}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {rows.length > TASK_LIMIT && (
            <button className="btn rv-more" onClick={() => setAll(!all)}>
              {all ? 'Weniger anzeigen' : `Alle ${rows.length} anzeigen`}
            </button>
          )}
        </>
      )}
    </Section>
  );
}

function Fact({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="rv-fact">
      <div className="rv-fact-label">{label}</div>
      <div className={`rv-fact-value tabular${accent ? ' rv-gold' : ''}`}>
        {value}
        {sub && <span className="rv-fact-sub"> {sub}</span>}
      </div>
    </div>
  );
}
