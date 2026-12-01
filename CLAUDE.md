# Projektanweisungen – Life OS 2.0

Standing Rules für die Arbeit an diesem Repo (mit Jasper abgestimmt am 2026-12-01).

## Kommunikation
- Antworten auf Deutsch, direkt, Stichpunkte, kurzes Fazit am Ende.
- Bei jedem Schritt kurz erklären, was gebaut wird und warum (Lernfokus).
- Kritisch sein, wenn eine Idee in die falsche Richtung geht.

## Arbeitsweise
- Die Spezifikation `docs/2026-12-01-spezifikation.md` ist die Quelle für alle Anforderungen.
  Bewusste Abweichungen stehen in `docs/2026-12-01-abweichungen.md`.
- Doku-Dateien heißen `JJJJ-MM-TT-name.md`; Code-Dateien folgen den normalen Konventionen.
- Vor jedem Merge: `npm run typecheck`, `npm test` und `npx vite build` fehlerfrei (CI prüft das automatisch).
- Nichts Bestehendes ohne Rückfrage löschen oder überschreiben.
- Am Ende jeder Aufgabe alle erstellten/geänderten Dateien auflisten.
- Rückfragen nur, wenn es wirklich nicht weitergeht.

## Technik
- React 19 + TypeScript (strict) + Vite, Zustand als Store, IndexedDB (idb-keyval) als lokaler Speicher, PWA via vite-plugin-pwa.
- Alle Datenänderungen laufen über Actions in `src/store/store.ts` (Autosave + Rückgängig + spätere Sync an einer Stelle).
- Farben/Radien nur über CSS-Variablen aus `src/styles/tokens.css`.
- Datensätze haben `id` (UUID), `updatedAt`, `deleted` → vorbereitet für Supabase-Sync (später, gemeinsam mit Jasper).
