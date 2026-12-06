import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Header, MobileNav } from './layout/Header';
import { Toasts } from './layout/Toasts';
import { useSettings } from './store/selectors';
import { useUI } from './store/ui';
import { StartPage } from './features/start/StartPage';
import { CommandBar } from './features/command/CommandBar';
import { ShortcutsDialog } from './features/command/ShortcutsDialog';
import { GlobalHotkeys } from './features/command/GlobalHotkeys';
import { RecurringListDialog } from './features/start/RecurringListDialog';
import { useMediaQuery } from './lib/hooks';
import { hasWelcomed } from './lib/welcome';
import { WelcomeScreen } from './features/welcome/WelcomeScreen';

// Seiten werden erst beim ersten Öffnen geladen (kleinerer Start-Download)
const PlanPage = lazy(() => import('./features/plan/PlanPage').then((m) => ({ default: m.PlanPage })));
const CalendarPage = lazy(() => import('./features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const FocusPage = lazy(() => import('./features/focus/FocusPage').then((m) => ({ default: m.FocusPage })));
const GoalsPage = lazy(() => import('./features/goals/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const GoalEditor = lazy(() => import('./features/goals/GoalEditor').then((m) => ({ default: m.GoalEditor })));
const ReviewPage = lazy(() => import('./features/review/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));

/** Wendet Design (Hell/Dunkel/System), Oberflächengröße und "Bewegung reduzieren" an */
function useAppearance() {
  const s = useSettings();
  const prefersLight = useMediaQuery('(prefers-color-scheme: light)');
  useEffect(() => {
    const theme = s.theme === 'system' ? (prefersLight ? 'light' : 'dark') : s.theme;
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.reduceMotion = String(s.reduceMotion);
    // Oberflächengröße: CSS-zoom auf body (alle Größen sind in px angegeben)
    document.body.style.zoom = s.uiScale === 100 ? '' : String(s.uiScale / 100);
    root.style.setProperty('--zoom', String(s.uiScale / 100));
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f3ef' : '#0e0e10');
  }, [s.theme, s.reduceMotion, s.uiScale, prefersLight]);
}

export default function App() {
  useAppearance();
  const immersive = useUI((s) => s.immersive);
  // Erster Start auf diesem Gerät: erst den Namen abfragen, dann die App zeigen
  const [welcomed, setWelcomed] = useState(hasWelcomed);
  if (!welcomed) return <WelcomeScreen onDone={() => setWelcomed(true)} />;
  return (
    <BrowserRouter>
      <div className="app-shell">
        <div className={immersive ? 'header-wrap immersive' : 'header-wrap'}>
          <Header />
        </div>
        <main className="app-main">
          <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<StartPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/focus" element={<FocusPage />} />
            <Route path="/ziele" element={<GoalsPage />} />
            <Route path="/weekly-review" element={<ReviewPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<StartPage />} />
          </Routes>
          </Suspense>
        </main>
        {!immersive && <MobileNav />}
        <GlobalHotkeys />
        <CommandBar />
        <ShortcutsDialog />
        <RecurringListDialog />
        <Suspense fallback={null}>
          <GoalEditor />
        </Suspense>
        <Toasts />
      </div>
    </BrowserRouter>
  );
}
