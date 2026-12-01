import { useEffect, useRef, useState } from 'react';

/** Aktuelle Zeit, die sich alle `ms` aktualisiert (für laufende Timer, Jetzt-Linie) */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** true, wenn der Fokus in einem Eingabefeld liegt – dann keine Einzeltasten-Kürzel auslösen */
export function isTyping(e: KeyboardEvent | Event): boolean {
  const el = (e.target as HTMLElement | null) ?? null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
}

/** Klick außerhalb eines Elements */
export function useClickOutside<T extends HTMLElement>(onOutside: () => void, active = true) {
  const ref = useRef<T>(null);
  const cb = useRef(onOutside);
  cb.current = onOutside;
  useEffect(() => {
    if (!active) return;
    const handler = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) cb.current();
    };
    // verzögert registrieren, damit der öffnende Klick nicht sofort schließt
    const id = setTimeout(() => document.addEventListener('pointerdown', handler), 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('pointerdown', handler);
    };
  }, [active]);
  return ref;
}

export function useMediaQuery(q: string): boolean {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const h = () => setM(mq.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, [q]);
  return m;
}

/** Plattform-abhängige Modifier-Anzeige ("Ctrl" bzw. "⌘") */
export const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const modKey = isMac ? '⌘' : 'Ctrl';
