// Einstellungen (/settings): links Profil, Barrierefreiheit, Daten & Backup, Offline;
// rechts die Präferenzen als Zeilen "Label links – Control rechts".
// Alles speichert sofort (Autosave über den Store) – es gibt keinen Speichern-Button.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dialog, Segmented, Toggle } from '../../components/ui';
import { Icon } from '../../components/Icon';
import { useSettings } from '../../store/selectors';
import { useStore, browserTimezone } from '../../store/store';
import { useUI } from '../../store/ui';
import { exportJson, importJson } from '../../store/persist';
import { todayKey } from '../../lib/date';
import { useMediaQuery } from '../../lib/hooks';
import { PLAN_LAYOUTS } from '../command/actions';
import type { Settings } from '../../lib/types';
import { AccountSection } from './AccountSection';
import './settings.css';

const APP_VERSION = '0.1.0';
const toast = (m: string) => useUI.getState().showToast(m);

export function SettingsPage() {
  return (
    <div className="page settings-page">
      <h1 className="page-title">Einstellungen</h1>
      <div className="settings-grid">
        <div className="settings-col">
          <ProfileSection />
          <AccountSection />
          <AccessibilitySection />
          <DataSection />
          <OfflineSection />
        </div>
        <div className="settings-col">
          <PreferencesSection />
        </div>
      </div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="settings-section">
      <h2 className="section-title">{title}</h2>
      <div className="panel settings-panel">{children}</div>
    </section>
  );
}

/** Eine Zeile: Label (+ Beschreibung) links, Control rechts */
export function Row({ label, hint, children, stack }: { label: ReactNode; hint?: ReactNode; children: ReactNode; stack?: boolean }) {
  return (
    <div className={`settings-row${stack ? ' stack' : ''}`}>
      <div className="settings-row-text">
        <div className="settings-row-label">{label}</div>
        {hint && <div className="settings-row-hint">{hint}</div>}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  );
}

// ---------- Profil ----------
function ProfileSection() {
  const s = useSettings();
  const update = useStore((st) => st.updateSettings);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(s.displayName);
  const initial = (s.displayName || 'L').trim().charAt(0).toUpperCase();

  const commit = () => {
    const name = draft.trim();
    // leerer Name wird nicht übernommen – sonst hätte der Avatar keine Initiale
    if (name && name !== s.displayName) {
      update({ displayName: name });
      toast('Name gespeichert');
    }
    setEditing(false);
  };

  return (
    <Section title="Profil">
      <div className="settings-profile">
        <div className="avatar avatar-lg settings-avatar" aria-hidden="true">
          {initial}
        </div>
        <div className="settings-profile-text">
          {editing ? (
            <input
              className="input settings-name-input"
              value={draft}
              autoFocus
              maxLength={40}
              aria-label="Name"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  setDraft(s.displayName);
                  setEditing(false);
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="settings-name"
              onClick={() => {
                setDraft(s.displayName);
                setEditing(true);
              }}
              title="Namen ändern"
            >
              <span>{s.displayName || 'Ohne Namen'}</span>
              <Icon name="pencil" size={13} />
            </button>
          )}
          <div className="meta">Lokales Profil auf diesem Gerät</div>
        </div>
      </div>
    </Section>
  );
}

// ---------- Barrierefreiheit ----------
function AccessibilitySection() {
  const s = useSettings();
  const update = useStore((st) => st.updateSettings);
  return (
    <Section title="Barrierefreiheit">
      <Row label="Bewegung reduzieren" hint="Schaltet Animationen und Übergänge ab. Die Systemeinstellung wird immer berücksichtigt.">
        <Toggle checked={s.reduceMotion} onChange={(v) => update({ reduceMotion: v })} label="Bewegung reduzieren" />
      </Row>
    </Section>
  );
}

// ---------- Daten & Backup ----------
interface PendingImport {
  name: string;
  text: string;
  goals: number;
  tasks: number;
  exportedAt?: string;
}

function DataSection() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);

  const doExport = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `life-os-backup-${todayKey()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // URL erst später freigeben, sonst bricht mancher Browser den Download ab
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Backup exportiert');
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // dieselbe Datei kann erneut gewählt werden
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const data = parsed?.data ?? parsed;
      if (!Array.isArray(data?.goals) || !Array.isArray(data?.tasks)) throw new Error('format');
      setPending({
        name: file.name,
        text,
        goals: data.goals.filter((g: { deleted?: boolean }) => !g.deleted).length,
        tasks: data.tasks.filter((t: { deleted?: boolean }) => !t.deleted).length,
        exportedAt: parsed?.exportedAt,
      });
    } catch {
      toast('Ungültige Backup-Datei');
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    try {
      importJson(pending.text);
      useStore.getState().materializeRecurrences();
      toast('Daten importiert');
    } catch {
      toast('Import fehlgeschlagen');
    }
    setPending(null);
  };

  return (
    <Section title="Daten & Backup">
      <p className="settings-text">
        Deine Daten liegen lokal in diesem Browser. Exportiere regelmäßig ein Backup, damit nichts verloren geht – zum Beispiel
        bevor du den Browser-Speicher löschst oder das Gerät wechselst.
      </p>
      <div className="settings-actions">
        <button type="button" className="btn" onClick={doExport}>
          <Icon name="download" size={14} /> Als JSON exportieren
        </button>
        <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
          <Icon name="upload" size={14} /> Importieren…
        </button>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={onFile} />
      </div>
      <Row label="App-Version">
        <span className="settings-value tabular">{APP_VERSION} · Web-App</span>
      </Row>

      <Dialog open={pending !== null} onClose={() => setPending(null)} width={420} labelledBy="import-title">
        <div className="dialog-head">
          <h2 className="dialog-title" id="import-title">
            Backup importieren?
          </h2>
        </div>
        <div className="dialog-body">
          <p className="settings-text settings-warn">
            <Icon name="upload" size={15} />
            <span>
              <strong>Alle lokalen Daten werden ersetzt</strong> durch den Inhalt der Datei. Das lässt sich nicht rückgängig machen.
            </span>
          </p>
          {pending && (
            <div className="settings-import-info">
              <div className="settings-import-file">{pending.name}</div>
              <div className="meta">
                {pending.goals} {pending.goals === 1 ? 'Ziel' : 'Ziele'} · {pending.tasks} {pending.tasks === 1 ? 'Aufgabe' : 'Aufgaben'}
                {pending.exportedAt && ` · exportiert am ${new Date(pending.exportedAt).toLocaleDateString('de-DE')}`}
              </div>
            </div>
          )}
          <p className="meta" style={{ margin: 0 }}>
            Tipp: Exportiere vorher ein Backup deiner aktuellen Daten.
          </p>
        </div>
        <div className="dialog-foot">
          <button type="button" className="btn btn-ghost" onClick={() => setPending(null)}>
            Abbrechen
          </button>
          <button type="button" className="btn btn-primary" onClick={confirmImport} autoFocus>
            Daten ersetzen
          </button>
        </div>
      </Dialog>
    </Section>
  );
}

// ---------- Offline ----------
function OfflineSection() {
  return (
    <Section title="Offline-Zugriff">
      <p className="settings-text">
        Life OS funktioniert auch ohne Internet. Einmal geladen, startet die App offline und speichert alles direkt auf diesem
        Gerät.
      </p>
      <div className="settings-install">
        <div className="settings-install-title">Zum Home-Bildschirm hinzufügen</div>
        <div className="settings-install-item">
          <span className="settings-install-os">iPhone / iPad</span>
          <span>
            In <b>Safari</b> öffnen → <b>Teilen</b> <Icon name="upload" size={12} /> → <b>Zum Home-Bildschirm</b>
          </span>
        </div>
        <div className="settings-install-item">
          <span className="settings-install-os">Windows</span>
          <span>
            In <b>Chrome</b> oder <b>Edge</b> öffnen → <b>Installieren</b>-Symbol rechts in der Adressleiste
          </span>
        </div>
      </div>
    </Section>
  );
}

// ---------- Präferenzen ----------
function WeeklyGoalInput() {
  const hours = useSettings().weeklyGoalHours;
  const update = useStore((st) => st.updateSettings);
  const [draft, setDraft] = useState(String(hours));
  useEffect(() => setDraft(String(hours)), [hours]);

  const commit = () => {
    const n = Math.round(Number(draft.replace(',', '.')));
    if (!Number.isFinite(n) || draft.trim() === '') {
      setDraft(String(hours));
      return;
    }
    const clamped = Math.min(80, Math.max(1, n));
    setDraft(String(clamped));
    if (clamped !== hours) update({ weeklyGoalHours: clamped });
  };

  return (
    <label className="settings-number">
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={1}
        max={80}
        value={draft}
        aria-label="Wochenziel in Stunden"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
      />
      <span>h</span>
    </label>
  );
}

function PreferencesSection() {
  const s = useSettings();
  const update = useStore((st) => st.updateSettings);
  const narrow = useMediaQuery('(max-width: 720px)');
  const set = <K extends keyof Settings>(key: K) => (v: Settings[K]) => update({ [key]: v } as Partial<Settings>);
  const tz = browserTimezone();

  return (
    <Section title="Präferenzen">
      <Row label="Wochenziel" hint="Stunden pro Woche, 1–80">
        <WeeklyGoalInput />
      </Row>
      <Row label="Stundenformat">
        <Segmented
          value={s.hourFormat}
          onChange={set('hourFormat')}
          options={[
            { value: 'decimal', label: '1,5h' },
            { value: 'hm', label: '1h 30m' },
          ]}
        />
      </Row>
      <Row label="Uhrzeitformat">
        <Segmented
          value={s.clockFormat}
          onChange={set('clockFormat')}
          options={[
            { value: '12', label: '12 Stunden' },
            { value: '24', label: '24 Stunden' },
          ]}
        />
      </Row>
      <Row label="Darstellung">
        <Segmented
          value={s.theme}
          onChange={set('theme')}
          options={[
            { value: 'dark', label: 'Dunkel' },
            { value: 'light', label: 'Hell' },
            { value: 'system', label: 'System' },
          ]}
        />
      </Row>
      <Row label="Anzeigezeitzone" hint="Zeiten werden in der Zeitzone dieses Geräts angezeigt.">
        <select className="input settings-select" disabled value="auto" aria-label="Anzeigezeitzone">
          <option value="auto">Automatisch · {tz}</option>
        </select>
      </Row>
      <Row label="Planlayout" hint="Spaltenbreite im Wochenplan · nur dieses Gerät">
        {narrow ? (
          <select className="input settings-select" value={s.planLayout} onChange={(e) => set('planLayout')(e.target.value as Settings['planLayout'])} aria-label="Planlayout">
            {PLAN_LAYOUTS.map((l) => (
              <option key={l.value} value={l.value}>
                {l.label}
              </option>
            ))}
          </select>
        ) : (
          <Segmented value={s.planLayout} onChange={set('planLayout')} options={PLAN_LAYOUTS} size="sm" />
        )}
      </Row>
      <Row label="Oberflächengröße" hint="Gilt nur für dieses Gerät">
        <Segmented
          value={s.uiScale}
          onChange={set('uiScale')}
          options={[100, 110, 125, 150].map((v) => ({ value: v as Settings['uiScale'], label: `${v} %` }))}
        />
      </Row>
    </Section>
  );
}
