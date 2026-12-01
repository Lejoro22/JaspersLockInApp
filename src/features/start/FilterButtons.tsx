// Kleine Kopf-Buttons, die Start und Plan teilen: Ziel-Filter und "Sonstiges ein/aus".
import { useState } from 'react';
import { useStore } from '../../store/store';
import { useActiveGoals, useSettings } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Icon } from '../../components/Icon';
import { Floating, GoalDot, MenuItem } from '../../components/ui';

export function GoalFilterButton() {
  const goals = useActiveGoals();
  const filter = useUI((s) => s.goalFilter);
  const setFilter = useUI((s) => s.setGoalFilter);
  const [btn, setBtn] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  // gelöschte/abgeschlossene Ziele im Filter ignorieren
  const active = filter.filter((id) => goals.some((g) => g.id === id));

  const toggle = (id: string) => setFilter(active.includes(id) ? active.filter((x) => x !== id) : [...active, id]);

  return (
    <>
      <button
        ref={setBtn}
        type="button"
        className={`icon-btn start-filter-btn${active.length ? ' on' : ''}`}
        onClick={() => setOpen((v) => !v)}
        title="Nach Zielen filtern"
        aria-label="Nach Zielen filtern"
        aria-expanded={open}
      >
        <Icon name="filter" size={14} />
        {active.length > 0 && <span className="start-filter-count">{active.length}</span>}
      </button>
      <Floating anchor={btn} open={open} onClose={() => setOpen(false)}>
        <div className="menu">
          <MenuItem onClick={() => setFilter([])} active={active.length === 0}>
            Alle Ziele
          </MenuItem>
          {goals.length > 0 && <div className="menu-sep" />}
          {goals.map((g) => (
            <MenuItem key={g.id} onClick={() => toggle(g.id)} active={active.includes(g.id)}>
              <GoalDot color={g.color} /> {g.title}
            </MenuItem>
          ))}
        </div>
      </Floating>
    </>
  );
}

export function OtherToggleButton() {
  const { showOther } = useSettings();
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => useStore.getState().updateSettings({ showOther: !showOther })}
      title={showOther ? 'Aufgaben ohne Ziel ausblenden (V)' : 'Aufgaben ohne Ziel einblenden (V)'}
      aria-label={showOther ? 'Aufgaben ohne Ziel ausblenden' : 'Aufgaben ohne Ziel einblenden'}
      aria-pressed={!showOther}
    >
      <Icon name={showOther ? 'eye' : 'eyeOff'} size={15} />
    </button>
  );
}
