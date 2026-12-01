// Dialog "Wiederkehrende Aufgaben": alle Serien auf einen Blick, mit "Beenden".
// Wird global in App.tsx gerendert und über useUI.recurringListOpen gesteuert.
import { useStore } from '../../store/store';
import { useGoals, useRecurrences } from '../../store/selectors';
import { useUI } from '../../store/ui';
import { Dialog, Empty, GoalDot } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { recurrenceSummary } from './taskUtils';
import './start.css';

export function RecurringListDialog() {
  const open = useUI((s) => s.recurringListOpen);
  const setOpen = useUI((s) => s.setRecurringListOpen);
  const recurrences = useRecurrences();
  const goals = useGoals();
  const close = () => setOpen(false);
  const list = [...recurrences].sort((a, b) => a.title.localeCompare(b.title, 'de'));

  return (
    <Dialog open={open} onClose={close} width={460} labelledBy="reclist-title">
      <div className="dialog-head">
        <h2 className="dialog-title" id="reclist-title">
          Wiederkehrende Aufgaben
        </h2>
        <button type="button" className="icon-btn" onClick={close} aria-label="Schließen">
          <Icon name="close" size={16} />
        </button>
      </div>
      <div className="dialog-body reclist-body">
        {list.length === 0 ? (
          <Empty icon="repeat" title="Keine wiederkehrenden Aufgaben">
            Öffne bei einer Aufgabe „···“ → Wiederholen, um eine Serie anzulegen.
          </Empty>
        ) : (
          <ul className="reclist">
            {list.map((r) => {
              const goal = goals.find((g) => g.id === r.goalId) ?? null;
              return (
                <li key={r.id} className="reclist-item">
                  <GoalDot color={goal?.color} size={8} />
                  <div className="reclist-text">
                    <div className="reclist-title">{r.title}</div>
                    <div className="meta">
                      {recurrenceSummary(r)}
                      {goal ? ` · ${goal.title}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost reclist-end"
                    onClick={() => {
                      useStore.getState().deleteRecurrence(r.id);
                      useUI.getState().showToast('Serie beendet', { undo: true });
                    }}
                  >
                    Serie beenden
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
