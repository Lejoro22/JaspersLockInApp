// Begrüßungsbildschirm beim ersten Öffnen: fragt nach dem Namen.
// Der Name landet über die Store-Action in den Einstellungen (Autosave in IndexedDB).
import { useState, type FormEvent } from 'react';
import { Logo } from '../../components/ui';
import { cleanName, markWelcomed } from '../../lib/welcome';
import { useStore } from '../../store/store';
import './welcome.css';

export function WelcomeScreen({ onDone }: { onDone: () => void }) {
  const updateSettings = useStore((s) => s.updateSettings);
  const [draft, setDraft] = useState('');
  const name = cleanName(draft);

  const finish = (displayName: string) => {
    updateSettings({ displayName });
    markWelcomed();
    onDone();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (name) finish(name);
  };

  return (
    <div className="welcome">
      <form className="welcome-card" onSubmit={submit}>
        <Logo size={34} />
        <h1 className="welcome-title">Willkommen bei Life OS</h1>
        <p className="welcome-sub">Wie darf ich dich nennen? Der Name bleibt auf diesem Gerät und taucht in deiner Begrüßung auf.</p>
        <input
          className="input welcome-input"
          value={draft}
          autoFocus
          maxLength={40}
          placeholder="Dein Name"
          aria-label="Dein Name"
          autoComplete="given-name"
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-lg welcome-btn" disabled={!name}>
          Los geht’s
        </button>
        <button type="button" className="welcome-skip" onClick={() => finish('')}>
          Ohne Namen fortfahren
        </button>
        <p className="welcome-note">Du kannst den Namen jederzeit in den Einstellungen ändern.</p>
      </form>
    </div>
  );
}
