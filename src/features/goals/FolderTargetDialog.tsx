// Kleiner Dialog "Stundenziel für Ordner": An/Aus + Stunden pro Woche. Speichert sofort (Autosave).
import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Dialog, Toggle } from '../../components/ui';
import { useFolders } from '../../store/selectors';
import { useStore } from '../../store/store';
import type { ID } from '../../lib/types';
import { HoursInput } from './HoursInput';

export function FolderTargetDialog({ folderId, onClose }: { folderId: ID; onClose: () => void }) {
  const folder = useFolders().find((f) => f.id === folderId);
  const updateFolder = useStore((s) => s.updateFolder);
  const [hours, setHours] = useState<number>(folder?.weeklyTargetHours ?? 10);
  if (!folder) return null;

  const on = folder.showTarget;
  return (
    <Dialog open onClose={onClose} width={380} className="ftd" labelledBy="ftd-title">
      <div className="ftd-body">
        <div className="ftd-head">
          <span className="goals-folder-icon">
            <Icon name="folder" size={15} />
          </span>
          <div>
            <h2 id="ftd-title" className="ftd-title">
              Stundenziel
            </h2>
            <div className="ftd-sub">für „{folder.name}“ – alle Ziele im Ordner zusammen</div>
          </div>
        </div>

        <label className="ftd-row">
          <span>
            <span className="ftd-row-title">Stundenziel anzeigen</span>
            <span className="ftd-row-sub">Fortschritt im Ordner und im Rückblick zeigen</span>
          </span>
          <Toggle
            checked={on}
            label="Stundenziel anzeigen"
            onChange={(v) =>
              updateFolder(folder.id, {
                showTarget: v,
                weeklyTargetHours: v ? (folder.weeklyTargetHours ?? hours) : folder.weeklyTargetHours,
              })
            }
          />
        </label>

        <div className={`ftd-hours${on ? '' : ' is-off'}`}>
          <HoursInput
            value={hours}
            disabled={!on}
            onChange={(h) => {
              setHours(h);
              updateFolder(folder.id, { weeklyTargetHours: h });
            }}
          />
          <span className="ftd-unit">Stunden pro Woche</span>
        </div>
      </div>
      <div className="ftd-foot">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          Fertig
        </button>
      </div>
    </Dialog>
  );
}
