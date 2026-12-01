// Konto & Sync: Anmeldung bei Supabase und Status des Abgleichs zwischen Geräten.
import { useState, type FormEvent } from 'react';
import { Section, Row } from './SettingsPage';
import { Icon } from '../../components/Icon';
import { useUI } from '../../store/ui';
import { signIn, signOut, signUp, syncConfigured, syncNow, useSyncStatus, type SyncPhase } from '../../sync/sync';
import { useNow } from '../../lib/hooks';

const PHASE_LABEL: Record<SyncPhase, string> = {
  off: 'Nicht eingerichtet',
  'signed-out': 'Nicht angemeldet',
  syncing: 'Synchronisiert …',
  synced: 'Synchronisiert',
  offline: 'Offline – wird nachgeholt',
  error: 'Fehler beim Abgleich',
};

function ago(ms: number, now: number) {
  const s = Math.round((now - ms) / 1000);
  if (s < 10) return 'gerade eben';
  if (s < 60) return `vor ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `vor ${m} min`;
  return `vor ${Math.round(m / 60)} h`;
}

export function AccountSection() {
  const st = useSyncStatus();
  const now = useNow(10_000);

  if (!syncConfigured) {
    return (
      <Section title="Konto & Sync">
        <p className="settings-text">
          Die Cloud-Synchronisierung ist noch nicht eingerichtet. Deine Daten liegen nur in diesem Browser. Sobald Supabase
          verbunden ist, kannst du dich hier anmelden und Laptop, iPhone und iPad abgleichen.
        </p>
      </Section>
    );
  }

  if (st.phase === 'signed-out') return <LoginForm />;

  return (
    <Section title="Konto & Sync">
      <Row label={st.email ?? 'Angemeldet'} hint="Deine Daten werden mit allen Geräten abgeglichen, auf denen du angemeldet bist.">
        <button type="button" className="btn btn-danger" onClick={() => void signOut()}>
          <Icon name="logout" size={14} /> Abmelden
        </button>
      </Row>
      <Row
        label={
          <span className="acct-status">
            <span className={`acct-dot acct-${st.phase}`} />
            {PHASE_LABEL[st.phase]}
          </span>
        }
        hint={
          st.error && st.phase === 'error'
            ? st.error
            : st.lastSyncedAt
              ? `Zuletzt ${ago(st.lastSyncedAt, now)}${st.pending ? ` · ${st.pending} Änderung(en) ausstehend` : ''}`
              : undefined
        }
      >
        <button type="button" className="btn" onClick={() => void syncNow()} disabled={st.phase === 'syncing'}>
          <Icon name="repeat" size={14} /> Jetzt abgleichen
        </button>
      </Row>
    </Section>
  );
}

function LoginForm() {
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'in') {
        await signIn(email.trim(), password);
        useUI.getState().showToast('Angemeldet – Daten werden abgeglichen');
      } else {
        const r = await signUp(email.trim(), password);
        if (r === 'confirm-email') setInfo('Fast geschafft: Bestätige den Link in deinem Postfach und melde dich dann an.');
        else useUI.getState().showToast('Konto erstellt – Daten werden abgeglichen');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Konto & Sync">
      <form className="acct-form" onSubmit={submit}>
        <p className="settings-text">
          Melde dich an, um deine Daten zwischen Laptop, iPhone und iPad abzugleichen. Lokale Daten auf diesem Gerät werden
          dabei übernommen.
        </p>
        <label className="field-label" htmlFor="acct-email">
          E-Mail
        </label>
        <input id="acct-email" className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="field-label" htmlFor="acct-pw">
          Passwort
        </label>
        <input
          id="acct-pw"
          className="input"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          minLength={6}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <div className="acct-msg-error">{error}</div>}
        {info && <div className="acct-msg-info">{info}</div>}
        <div className="acct-actions">
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? '…' : mode === 'in' ? 'Anmelden' : 'Konto erstellen'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
            {mode === 'in' ? 'Noch kein Konto? Registrieren' : 'Schon ein Konto? Anmelden'}
          </button>
        </div>
      </form>
    </Section>
  );
}
