// Kalender: Wochenraster mit erfassten Zeitblöcken, Erfassen durch Ziehen, Bearbeiten per Klick.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react';
import { OTHER_COLOR } from '../../store/store';
import { useEntries, useGoals, useSettings, useTasks } from '../../store/selectors';
import { ProgressBar } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { addDaysKey, fmt, minutesOfDay, todayKey, weekDays, weekRangeLabel, weekStart } from '../../lib/date';
import { formatClock, formatHourLabel, formatHours } from '../../lib/format';
import { entryDurationMs, sumDay, sumWeek } from '../../lib/stats';
import { useMediaQuery, useNow } from '../../lib/hooks';
import type { DateKey, ID } from '../../lib/types';
import { layoutDay, minToHHMM, type Segment } from './calUtil';
import { LogWorkDialog, type LogWorkInitial } from './LogWorkDialog';
import { EditEntryDialog } from './EditEntryDialog';
import './calendar.css';

/** Höhe einer Stunde im Raster (px) */
const HOUR_H = 44;
const DAY_MIN = 24 * 60;
const SNAP = 15;
const HOUR_MS = 3_600_000;

interface DragSel {
  day: DateKey;
  startMin: number;
  endMin: number;
}

export function CalendarPage() {
  const settings = useSettings();
  const entries = useEntries();
  const tasks = useTasks();
  const goals = useGoals();
  const nowMs = useNow(20_000);
  const isPhone = useMediaQuery('(max-width: 720px)');

  const today = todayKey();
  const thisWeek = weekStart(today);
  const [week, setWeek] = useState<DateKey>(thisWeek);
  const days = weekDays(week);
  // Handy: Tagesansicht – gewählter Tag (heute, wenn in der Woche; sonst Montag)
  const [phoneDay, setPhoneDay] = useState<DateKey>(today);
  const activeDay = days.includes(phoneDay) ? phoneDay : days.includes(today) ? today : days[0];
  const visibleDays = isPhone ? [activeDay] : days;

  const [logInit, setLogInit] = useState<LogWorkInitial | null>(null);
  const [editId, setEditId] = useState<ID | null>(null);
  const editEntry = entries.find((e) => e.id === editId) ?? null;

  const goalMs = sumWeek(entries, week, { goalOnly: true, nowMs });
  const goalTargetMs = settings.weeklyGoalHours * HOUR_MS;

  const nowMin = minutesOfDay(new Date(nowMs));
  const todayIdx = visibleDays.indexOf(today);

  // Beim Öffnen/Wochenwechsel zur aktuellen Uhrzeit (bzw. 7 Uhr) scrollen
  const scrollRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    // aktuelle Woche: Jetzt-Linie bei ca. 40 % der sichtbaren Höhe, sonst ab 7 Uhr
    el.scrollTop = week === thisWeek ? Math.max(0, (nowMin / 60) * HOUR_H - el.clientHeight * 0.4) : 7 * HOUR_H;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week, isPhone]);

  const segmentsByDay = useMemo(() => {
    const m = new Map<DateKey, Segment[]>();
    for (const d of visibleDays) m.set(d, layoutDay(entries, d, nowMs));
    return m;
  }, [entries, visibleDays.join(), nowMs]); // eslint-disable-line react-hooks/exhaustive-deps

  const labelFor = (taskId: ID | null, goalId: ID | null) =>
    tasks.find((t) => t.id === taskId)?.title ?? goals.find((g) => g.id === goalId)?.title ?? 'Ohne Aufgabe';
  const colorFor = (goalId: ID | null) => goals.find((g) => g.id === goalId)?.color ?? OTHER_COLOR;

  // ---------- Ziehen zum Erfassen ----------
  const [drag, setDrag] = useState<DragSel | null>(null);
  const dragAnchor = useRef(0);
  const lastPointer = useRef<string>('mouse');

  /** Bis wohin darf an diesem Tag erfasst werden? (Zukunft gesperrt) */
  const maxMinFor = (day: DateKey) => (day < today ? DAY_MIN : day > today ? 0 : Math.floor(nowMin));

  const minuteAt = (e: RPointerEvent<HTMLElement> | React.MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    // über das Verhältnis rechnen → funktioniert auch bei Oberflächen-Zoom
    return Math.max(0, Math.min(DAY_MIN, ((e.clientY - r.top) / r.height) * DAY_MIN));
  };

  const onColDown = (day: DateKey) => (e: RPointerEvent<HTMLDivElement>) => {
    lastPointer.current = e.pointerType;
    // Touch: Ziehen würde mit dem Scrollen kollidieren → dort per Antippen (onClick)
    if (e.pointerType === 'touch' || e.button !== 0) return;
    if ((e.target as HTMLElement).closest('.cal-block')) return;
    const max = maxMinFor(day);
    const m = Math.floor(minuteAt(e) / SNAP) * SNAP;
    if (m >= max) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragAnchor.current = m;
    setDrag({ day, startMin: m, endMin: Math.min(m + SNAP, max) });
  };
  const onColMove = (day: DateKey) => (e: RPointerEvent<HTMLDivElement>) => {
    if (!drag || drag.day !== day) return;
    const max = maxMinFor(day);
    const cur = Math.min(max, Math.round(minuteAt(e) / SNAP) * SNAP);
    const a = dragAnchor.current;
    const next =
      cur > a ? { startMin: a, endMin: cur } : { startMin: Math.max(0, Math.min(cur, a)), endMin: Math.min(a + SNAP, max) };
    if (next.startMin !== drag.startMin || next.endMin !== drag.endMin) setDrag({ day, ...next });
  };
  const onColUp = () => {
    if (!drag) return;
    if (drag.endMin > drag.startMin) {
      setLogInit({ date: drag.day, start: minToHHMM(drag.startMin), end: minToHHMM(drag.endMin) });
    }
    setDrag(null);
  };
  // Antippen auf dem Handy: 1-Stunden-Vorschlag ab der angetippten Viertelstunde
  const onColClick = (day: DateKey) => (e: React.MouseEvent<HTMLDivElement>) => {
    if (lastPointer.current !== 'touch') return;
    if ((e.target as HTMLElement).closest('.cal-block')) return;
    const max = maxMinFor(day);
    const m = Math.floor(minuteAt(e) / SNAP) * SNAP;
    if (m >= max) return;
    setLogInit({ date: day, start: minToHHMM(m), end: minToHHMM(Math.min(m + 60, max)) });
  };

  const openLogNow = () => {
    // Vorschlag: die letzte volle Stunde bis jetzt
    const end = Math.floor(nowMin);
    const start = Math.max(0, end - 60);
    setLogInit({ date: today, start: minToHHMM(start), end: minToHHMM(end) });
  };

  // Escape bricht ein laufendes Ziehen ab
  useEffect(() => {
    if (!drag) return;
    const h = (e: KeyboardEvent) => e.key === 'Escape' && setDrag(null);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [drag]);

  const cols = { '--cal-cols': visibleDays.length } as CSSProperties;

  return (
    <div className="page cal-page">
      <header className="cal-head">
        <h1 className="page-title">Kalender</h1>
        <div className="cal-nav">
          <button className="icon-btn" onClick={() => setWeek(addDaysKey(week, -7))} aria-label="Vorherige Woche">
            <Icon name="chevronLeft" size={16} />
          </button>
          <span className="cal-range tabular">{weekRangeLabel(week)}</span>
          <button className="icon-btn" onClick={() => setWeek(addDaysKey(week, 7))} aria-label="Nächste Woche">
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
        <button className="btn" disabled={week === thisWeek} onClick={() => setWeek(thisWeek)}>
          <Icon name="calendar" size={14} /> Diese Woche
        </button>
        <button className="btn" onClick={openLogNow}>
          <Icon name="plus" size={14} /> Arbeit erfassen
        </button>
        <div className="cal-goal">
          <span className="cal-goal-text">
            <strong className="tabular">{formatHours(goalMs, settings.hourFormat)}</strong> / {settings.weeklyGoalHours}h Ziel-Zeit
          </span>
          <ProgressBar value={goalTargetMs ? goalMs / goalTargetMs : 0} width={110} />
        </div>
      </header>

      {isPhone && (
        <div className="cal-daytabs" role="tablist">
          {days.map((d) => {
            const ms = sumDay(entries, d, { nowMs });
            return (
              <button
                key={d}
                role="tab"
                aria-selected={d === activeDay}
                className={`cal-daytab${d === activeDay ? ' on' : ''}${d === today ? ' today' : ''}`}
                onClick={() => setPhoneDay(d)}
              >
                <span className="cal-daytab-wd">{fmt(d, 'EEEEEE')}</span>
                <span className="cal-daytab-num tabular">{fmt(d, 'd')}</span>
                <span className="cal-daytab-sum tabular">{ms > 0 ? formatHours(ms, settings.hourFormat) : '·'}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="cal-grid panel" style={cols}>
        {/* Handy: Tageskopf entfällt, der Tages-Umschalter oben zeigt Datum und Summe */}
        {!isPhone && (
        <div className="cal-dayhead">
          <div className="cal-gutter" />
          {visibleDays.map((d) => {
            const ms = sumDay(entries, d, { nowMs });
            return (
              <div key={d} className={`cal-dayhead-cell${d === today ? ' today' : ''}`}>
                <span className="cal-wd">{fmt(d, 'EEE')}</span>
                <span className="cal-dnum tabular">{fmt(d, 'd')}</span>
                <span className="cal-dsum tabular">{ms > 0 ? formatHours(ms, settings.hourFormat) : ''}</span>
              </div>
            );
          })}
        </div>
        )}

        <div className="cal-scroll" ref={scrollRef}>
          <div className="cal-body" style={{ height: 24 * HOUR_H, '--hour-h': `${HOUR_H}px` } as CSSProperties}>
            <div className="cal-axis">
              {Array.from({ length: 23 }, (_, i) => i + 1).map((h) => (
                <span key={h} className="cal-hour tabular" style={{ top: h * HOUR_H }}>
                  {formatHourLabel(h, settings.clockFormat)}
                </span>
              ))}
            </div>
            <div className="cal-days">
              {visibleDays.map((d) => {
                const pastMin = d < today ? DAY_MIN : d > today ? 0 : nowMin;
                const canLog = maxMinFor(d) > 0;
                return (
                  <div
                    key={d}
                    className={`cal-col${d === today ? ' today' : ''}${canLog ? ' can-log' : ''}`}
                    onPointerDown={onColDown(d)}
                    onPointerMove={onColMove(d)}
                    onPointerUp={onColUp}
                    onPointerCancel={() => setDrag(null)}
                    onClick={onColClick(d)}
                  >
                    {pastMin > 0 && <div className="cal-past" style={{ height: (pastMin / 60) * HOUR_H }} />}
                    {segmentsByDay.get(d)?.map((s) => {
                      const color = colorFor(s.entry.goalId);
                      const top = (s.startMin / 60) * HOUR_H;
                      const h = Math.max(8, ((s.endMin - s.startMin) / 60) * HOUR_H);
                      const running = s.entry.end === null;
                      const title = labelFor(s.entry.taskId, s.entry.goalId);
                      // Beschriftung mit den echten Zeiten des ganzen Eintrags (auch wenn er über Mitternacht geht)
                      const durMs = entryDurationMs(s.entry, nowMs);
                      const timeLabel = `${formatClock(new Date(s.entry.start), settings.clockFormat)}–${
                        running ? 'jetzt' : formatClock(new Date(s.entry.end!), settings.clockFormat)
                      }`;
                      return (
                        <button
                          key={s.entry.id}
                          type="button"
                          className={`cal-block${running ? ' running' : ''}${s.contBefore ? ' cont-before' : ''}${s.contAfter ? ' cont-after' : ''}${h < 30 ? ' short' : ''}`}
                          style={
                            {
                              top,
                              height: h,
                              left: `calc(${(s.col / s.cols) * 100}% + 2px)`,
                              width: `calc(${100 / s.cols}% - 4px)`,
                              '--c': color,
                            } as CSSProperties
                          }
                          title={`${title} · ${timeLabel}`}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={() => setEditId(s.entry.id)}
                        >
                          <span className="cal-block-title">{title}</span>
                          {h >= 30 && (
                            <span className="cal-block-time tabular">
                              {timeLabel} · {formatHours(durMs, settings.hourFormat)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {drag?.day === d && (
                      <div
                        className="cal-drag"
                        style={{ top: (drag.startMin / 60) * HOUR_H, height: ((drag.endMin - drag.startMin) / 60) * HOUR_H }}
                      >
                        <span className="tabular">
                          {minToHHMM(drag.startMin)}–{minToHHMM(drag.endMin)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
              {todayIdx >= 0 && (
                <div className="cal-now" style={{ top: (nowMin / 60) * HOUR_H }} aria-hidden="true">
                  <span className="cal-now-dot" style={{ left: `${(todayIdx / visibleDays.length) * 100}%` }} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <p className="meta cal-hint">
        {isPhone ? 'Tippe in vergangene Zeit, um Arbeit zu erfassen.' : 'In vergangener Zeit nach unten ziehen, um Arbeit zu erfassen.'} Block anklicken zum Bearbeiten.
      </p>

      {logInit && <LogWorkDialog key={JSON.stringify(logInit)} initial={logInit} onClose={() => setLogInit(null)} />}
      {editEntry && <EditEntryDialog key={editEntry.id} entry={editEntry} onClose={() => setEditId(null)} />}
    </div>
  );
}

