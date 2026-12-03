// Tages-Zeitleiste (Spec 4.4): Stundenachse, Jetzt-Linie, schraffierte Zeitblöcke, ✓-Marker.
import { useEffect, useMemo, useRef, type CSSProperties } from 'react';
import { useEntries, useGoals, useSettings, useTasks } from '../../store/selectors';
import { OTHER_COLOR } from '../../store/store';
import { useNow } from '../../lib/hooks';
import { formatClock, formatHourLabel, formatHours } from '../../lib/format';
import { isoToKey, todayKey } from '../../lib/date';
import { dayEndMs, dayStartMs, overlapMs, sumDay } from '../../lib/stats';
import { Icon } from '../../components/Icon';

const HOUR_PX = 44;
const MIN_PX = HOUR_PX / 60;

export function DayTimeline() {
  const entries = useEntries();
  const tasks = useTasks();
  const goals = useGoals();
  const settings = useSettings();
  const hasRunning = entries.some((e) => e.end === null);
  // läuft ein Timer, jede Sekunde neu zeichnen (wachsender Balken), sonst jede halbe Minute (Jetzt-Linie)
  const now = useNow(hasRunning ? 1000 : 30_000);
  const day = todayKey();
  const from = dayStartMs(day);
  const to = dayEndMs(day);
  const scrollRef = useRef<HTMLDivElement>(null);

  const nowDate = new Date(now);
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes() + nowDate.getSeconds() / 60;

  // Beim Öffnen zur aktuellen Uhrzeit scrollen (etwas Luft darüber lassen)
  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = Math.max(0, nowMin * MIN_PX - el.clientHeight * 0.35);
    // nur beim ersten Rendern
  }, []);

  const taskById = useMemo(() => new Map(tasks.map((t) => [t.id, t])), [tasks]);
  const goalById = useMemo(() => new Map(goals.map((g) => [g.id, g])), [goals]);

  const blocks = entries
    .filter((e) => overlapMs(e, from, to, now) > 0)
    .map((e) => {
      const s = Math.max(new Date(e.start).getTime(), from);
      const end = e.end ? Math.min(new Date(e.end).getTime(), to) : Math.min(now, to);
      const top = ((s - from) / 60_000) * MIN_PX;
      const height = Math.max(3, ((end - s) / 60_000) * MIN_PX);
      const task = e.taskId ? taskById.get(e.taskId) : undefined;
      const goal = e.goalId ? goalById.get(e.goalId) : undefined;
      return {
        id: e.id,
        top,
        height,
        running: e.end === null,
        title: task?.title ?? goal?.title ?? 'Zeiteintrag',
        color: goal?.color ?? OTHER_COLOR,
        label: `${formatClock(new Date(s), settings.clockFormat)} – ${e.end ? formatClock(new Date(end), settings.clockFormat) : 'jetzt'}`,
        dur: formatHours(overlapMs(e, from, to, now), settings.hourFormat),
      };
    });

  const doneMarkers = tasks
    .filter((t) => t.doneAt && isoToKey(t.doneAt) === day)
    .map((t) => {
      const d = new Date(t.doneAt!);
      return {
        id: t.id,
        top: (d.getHours() * 60 + d.getMinutes()) * MIN_PX,
        title: t.title,
        time: formatClock(d, settings.clockFormat),
        color: (t.goalId && goalById.get(t.goalId)?.color) || OTHER_COLOR,
      };
    });

  const hours = Array.from({ length: 24 }, (_, h) => h);

  return (
    <div className="tl">
      <div className="tl-head">
        <h2 className="section-title">Heute</h2>
        <span className="meta tabular">{formatHours(sumDay(entries, day, { nowMs: now }), settings.hourFormat)} erfasst</span>
      </div>
      <div className="tl-scroll" ref={scrollRef}>
        <div className="tl-grid" style={{ height: 24 * HOUR_PX }}>
          {hours.map((h) => (
            <div key={h} className="tl-hour" style={{ top: h * HOUR_PX }}>
              <span className="tl-hour-label tabular">{/* Label ausblenden, wenn die Jetzt-Marke darüber liegt */}
                {h === 0 || Math.abs(h * 60 - nowMin) < 14 ? '' : formatHourLabel(h, settings.clockFormat)}</span>
            </div>
          ))}
          <div className="tl-track">
            {/* vergangener Teil des Tages leicht abgedunkelt */}
            <div className="tl-past" style={{ height: nowMin * MIN_PX }} />
            {blocks.map((b) => (
              <div
                key={b.id}
                className={`tl-block${b.running ? ' running' : ''}${b.height < 22 ? ' thin' : ''}`}
                style={{ top: b.top, height: b.height, '--c': b.running ? 'var(--accent)' : b.color } as CSSProperties}
                title={`${b.title}\n${b.label} · ${b.dur}`}
              >
                {b.height >= 16 && (
                  <span className="tl-block-text">
                    <span className="tl-block-title">{b.title}</span>
                    {b.height >= 34 && <span className="tl-block-time tabular">{b.label}</span>}
                  </span>
                )}
              </div>
            ))}
            {doneMarkers.map((m) => (
              <span
                key={m.id}
                className="tl-done"
                style={{ top: m.top, '--c': m.color } as CSSProperties}
                title={`Erledigt ${m.time}: ${m.title}`}
              >
                <Icon name="check" size={9} strokeWidth={3} />
              </span>
            ))}
          </div>
          <div className="tl-now" style={{ top: nowMin * MIN_PX }}>
            <span className="tl-now-label tabular">{formatClock(nowDate, settings.clockFormat)}</span>
            <span className="tl-now-dot" />
          </div>
        </div>
      </div>
    </div>
  );
}
