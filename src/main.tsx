import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import '@fontsource-variable/newsreader';
import './styles/tokens.css';
import './styles/global.css';
import App from './App';
import { initPersistence } from './store/persist';
import { useStore } from './store/store';
import { initSync } from './sync/sync';

// Nur in der Entwicklung: Store im Browser erreichbar (für Tests/Debugging)
if (import.meta.env.DEV) (window as unknown as { __store: typeof useStore }).__store = useStore;

// Erst Daten aus IndexedDB laden, dann die App rendern (kein "Flackern" leerer Listen)
initPersistence().then(() => {
  // Cloud-Sync starten (macht nichts, wenn keine Supabase-Daten hinterlegt sind)
  void initSync();
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// Service Worker registrieren (Offline + "Zum Home-Bildschirm")
if (import.meta.env.PROD) {
  import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
}
