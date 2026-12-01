// Wochenrückblick: Kennzahlen und einfache Diagramme (reine Divs, keine Chart-Library).
import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useEntries, useGoals, useSettings } from '../../store/selectors';
import { Empty, GoalDot } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { addDaysKey, diffDays, fmt, todayKey, weekDays, weekRangeLabel, weekStart } from '../../lib/date';
import { formatHours, percent } from '../../lib/format';
import { byGoal, sumDay, sumWeek } from '../../lib/stats';
import { useNow } from '../../lib/hooks';
import type { DateKey, Settings } from '../../lib/types';
import './review.css';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const WEEKS_BACK = 8;

/** Tagesdurchschnitt: unter einer Stunde in Minuten ("55m"), sonst Stunden ("1,2h") */
function formatAvg(ms: number, mode: Settings['hourFormat']) {
  if (ms > 0 && ms < HOUR && ms >= MINUTE) return `${Math.round(ms / MINUTE)}m`;
  return formatHours(ms, mode);
}

export function ReviewPage() {
  const settings = useSettings();
  const entries = useEntries();
  const goals = useGoals();
  const nowMs = useNow(60_000);
  const today = todayKey();
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState<DateKey>(thisWeek);
  const days = weekDays(week);
  const hf = settings.hourFormat;

  const goalMs = sumWeek(entries, week, { goalOnly: true, nowMs });
  const otherMs = sumWeek(entries, week, { otherOnly: true, nowMs });
  const totalMs = goalMs + otherMs;
  const targetMs = settings.weeklyGoalHours * HOUR;

  // Vergangene Tage der Woche: aktuelle Woche bis inkl. heute, vergangene Wochen 7, zukünftige 0
  const elapsedDays = week > thisWeek ? 0 : week === thisWeek ? diffDays(today, week) + 1 : 7;
  const avgMs = elapsedDays ? goalMs / elapsedDays : 0;
  const goalShare = percent(goalMs, totalMs);

  const perDay = days.map((d) => ({ day: d, ms: sumDay(entries, d, { goalOnly: true, nowMs }) }));
  const goalRows = byGoal(entries, goals, week, addDaysKey(week, 7), nowMs);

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

  const empty = totalMs === 0;
  const weeksSection = (
    <Section
      title="Ziel-Stunden · letzte Wochen"
      wide
      right={
        countedWeeks.length > 0 && (
          <span className="rv-avg">
            Durchschnitt über {countedWeeks.length} {countedWeeks.length === 1 ? 'Woche' : 'Wochen'}{' '}
            <strong className="tabular">{formatHours(weeklyAvg, hf)}</strong> /Woche
          </span>
        )
      }
    >
      <WeekColumns data={weeks} selected={week} thisWeek={thisWeek} hf={hf} />
    </Section>
  );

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
            {elapsedDays === 0 ? 'Woche hat noch nicht begonnen' : `Ziel-Zeit pro Tag · ${elapsedDays} ${elapsedDays === 1 ? 'Tag' : 'Tage'}`}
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
          <Section title="Ziel-Stunden · pro Tag">
            <DayColumns data={perDay} today={today} hf={hf} />
          </Section>

          <Section title="Stunden nach Ziel">
            {goalRows.length === 0 ? (
              <p className="meta rv-none">Diese Woche keine Zeit auf Ziele erfasst.</p>
            ) : (
              <ul className="rv-goals">
                {goalRows.map(({ goal, ms }) => (
                  <li key={goal.id} className="rv-goal">
                    <GoalDot color={goal.color} />
                    <span className="rv-goal-name">{goal.title}</span>
                    <span className="rv-goal-track">
                      <span style={{ width: `${(ms / goalRows[0].ms) * 100}%`, background: goal.color }} />
                    </span>
                    <span className="rv-goal-val tabular">{formatHours(ms, hf)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Ziel-Arbeit und Sonstiges" wide>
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
          </Section>

          {weeksSection}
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

/** Säulen Mo–So: Höhe relativ zum größten Tag; Wert über der Säule */
function DayColumns({ data, today, hf }: { data: { day: DateKey; ms: number }[]; today: DateKey; hf: Settings['hourFormat'] }) {
  const max = Math.max(...data.map((d) => d.ms), 1);
  return (
    <div className="rv-cols">
      {data.map(({ day, ms }) => (
        <div key={day} className={`rv-col${day === today ? ' today' : ''}`}>
          <Plot ms={ms} max={max} hf={hf} />
          <span className="rv-col-label">{fmt(day, 'EEEEEE')}</span>
        </div>
      ))}
    </div>
  );
}

function WeekColumns({
  data,
  selected,
  thisWeek,
  hf,
}: {
  data: { week: DateKey; ms: number }[];
  selected: DateKey;
  thisWeek: DateKey;
  hf: Settings['hourFormat'];
}) {
  const max = Math.max(...data.map((d) => d.ms), 1);
  return (
    <div className="rv-cols rv-cols-weeks">
      {data.map(({ week, ms }) => {
        const current = week === thisWeek;
        return (
          <div key={week} className={`rv-col${week === selected ? ' selected' : ''}${current ? ' today' : ''}`}>
            <Plot ms={ms} max={max} hf={hf} />
            <span className="rv-col-label">{current ? 'Bisher' : fmt(week, 'd.M.')}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Eine Säule: Wert schwebt direkt über dem Balken; leere Tage zeigen nur eine feine Grundlinie */
function Plot({ ms, max, hf }: { ms: number; max: number; hf: Settings['hourFormat'] }) {
  const h = ms > 0 ? Math.max(3, (ms / max) * 100) : 0;
  return (
    <span className="rv-plot" style={{ '--h': `${h}%` } as CSSProperties}>
      {ms > 0 && <span className="rv-col-val tabular">{formatHours(ms, hf)}</span>}
      <span className={`rv-col-bar${ms > 0 ? '' : ' zero'}`} />
    </span>
  );
}
