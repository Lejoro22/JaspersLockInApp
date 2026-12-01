// Feier-Banner nach dem Abschließen eines Ziels ("Gamification light").
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../../components/Icon';
import { useEntries, useGoal, useSettings } from '../../store/selectors';
import { sumAll } from '../../lib/stats';
import { formatHours } from '../../lib/format';
import { useGoalsUI } from './goalsUI';

/** overlay = schwebend (wenn das Ziel außerhalb der Ziele-Seite abgeschlossen wurde) */
export function CelebrationBanner({ overlay = false }: { overlay?: boolean }) {
  const id = useGoalsUI((s) => s.celebrateId);
  const celebrate = useGoalsUI((s) => s.celebrate);
  const setTab = useGoalsUI((s) => s.setTab);
  const goal = useGoal(id);
  const entries = useEntries();
  const settings = useSettings();
  const navigate = useNavigate();

  // Wird das Abschließen rückgängig gemacht, verschwindet das Banner von selbst
  const visible = !!goal && !!goal.completedAt;
  useEffect(() => {
    if (id && !visible) celebrate(null);
  }, [id, visible, celebrate]);

  // Als Overlay nach einigen Sekunden von selbst ausblenden
  useEffect(() => {
    if (!overlay || !visible) return;
    const t = setTimeout(() => celebrate(null), 9000);
    return () => clearTimeout(t);
  }, [overlay, visible, celebrate]);

  if (!goal || !visible) return null;
  const total = formatHours(sumAll(entries, { goalId: goal.id }), settings.hourFormat);

  return (
    <div className={`goals-celebrate${overlay ? ' goals-celebrate-overlay' : ''}`} role="status">
      <div className="goals-celebrate-trophy">
        <Icon name="trophy" size={30} strokeWidth={1.5} />
      </div>
      <div className="goals-celebrate-text">
        <div className="goals-celebrate-kicker">Ziel abgeschlossen</div>
        <div className="goals-celebrate-name">{goal.title}</div>
        <div className="goals-celebrate-sub">
          {total} voller Einsatz und Fortschritt. Halte kurz inne. Du hast es geschafft.
        </div>
        <button
          type="button"
          className="goals-celebrate-link"
          onClick={() => {
            setTab('done');
            celebrate(null);
            navigate('/ziele');
          }}
        >
          Abgeschlossene Ziele ansehen <Icon name="chevronRight" size={13} />
        </button>
      </div>
      <button type="button" className="icon-btn goals-celebrate-close" aria-label="Schließen" onClick={() => celebrate(null)}>
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
