import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Floating, Kbd, Logo, MenuItem } from '../components/ui';
import { Icon } from '../components/Icon';
import { useUI } from '../store/ui';
import { useSettings } from '../store/selectors';
import { useStore } from '../store/store';
import { modKey } from '../lib/hooks';
import { useSyncStatus } from '../sync/sync';
import './layout.css';

export const NAV = [
  { to: '/', label: 'Start', key: 'H', icon: 'sun' },
  { to: '/plan', label: 'Plan', key: 'P', icon: 'layout' },
  { to: '/calendar', label: 'Kalender', key: 'C', icon: 'calendar' },
  { to: '/focus', label: 'Fokus', key: 'F', icon: 'focus' },
  { to: '/ziele', label: 'Ziele', key: 'Q', icon: 'target' },
  { to: '/weekly-review', label: 'Rückblick', key: 'R', icon: 'trophy' },
] as const;

export function Header() {
  const setCommandOpen = useUI((s) => s.setCommandOpen);
  return (
    <header className="app-header">
      <NavLink to="/" className="app-logo" aria-label="Start">
        <Logo />
      </NavLink>
      <nav className="app-nav" aria-label="Hauptnavigation">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-tab${isActive ? ' active' : ''}`} title={`${n.label} (${n.key})`}>
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="header-right">
        <button type="button" className="search-trigger" onClick={() => setCommandOpen(true)}>
          <Icon name="search" size={14} />
          <span className="search-label">Suchen oder wechseln…</span>
          <Kbd>{modKey}+K</Kbd>
        </button>
        <ProfileMenu />
      </div>
    </header>
  );
}

function ProfileMenu() {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const settings = useSettings();
  const sync = useSyncStatus();
  const updateSettings = useStore((s) => s.updateSettings);
  const setShortcutsOpen = useUI((s) => s.setShortcutsOpen);
  const navigate = useNavigate();
  const initial = (settings.displayName || 'L').trim().charAt(0).toUpperCase();
  const isLight = settings.theme === 'light';
  const close = () => setOpen(false);
  return (
    <>
      <button ref={setAnchor} type="button" className="avatar" onClick={() => setOpen((o) => !o)} aria-label="Profilmenü">
        {initial}
      </button>
      <Floating anchor={anchor} open={open} onClose={close} placement="bottom-end" width={240}>
        <div className="profile-head">
          <div className="avatar avatar-lg">{initial}</div>
          <div>
            <div style={{ fontWeight: 500 }}>{settings.displayName || 'Profil'}</div>
            <div className="meta">{sync.email ?? (sync.phase === 'off' ? 'Lokal auf diesem Gerät' : 'Nicht angemeldet')}</div>
          </div>
        </div>
        <div className="menu">
          <MenuItem onClick={() => { close(); navigate('/settings'); }} right={<Kbd>{modKey}+,</Kbd>}>
            <Icon name="settings" size={14} /> Einstellungen
          </MenuItem>
          <MenuItem onClick={() => { updateSettings({ theme: isLight ? 'dark' : 'light' }); close(); }}>
            <Icon name={isLight ? 'moon' : 'sun'} size={14} /> {isLight ? 'Dunkles Design' : 'Helles Design'}
          </MenuItem>
          <MenuItem onClick={() => { close(); setShortcutsOpen(true); }} right={<Kbd>?</Kbd>}>
            <Icon name="keyboard" size={14} /> Tastenkürzel
          </MenuItem>
        </div>
      </Floating>
    </>
  );
}

/** Navigation unten auf dem Handy */
export function MobileNav() {
  return (
    <nav className="mobile-nav" aria-label="Navigation">
      {NAV.map((n) => (
        <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `mobile-tab${isActive ? ' active' : ''}`}>
          <Icon name={n.icon} size={19} />
          <span>{n.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
