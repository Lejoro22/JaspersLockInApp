# Life OS 2.0

Zeit- und Fokus-App, die Aufgaben an Ziele koppelt: Jede gearbeitete Stunde zahlt auf ein Ziel ein.

**Bereiche:** Start (heute) · Plan (Woche, Drag & Drop) · Kalender (Zeitblöcke) · Fokus (Vollbild-Timer) · Ziele · Rückblick (Statistiken)
**Extras:** Befehlsleiste `Ctrl+K`, Tastenkürzel (`?`), Rückgängig `Ctrl+Z`, Wiederholungen, Hell/Dunkel, offline nutzbar (PWA)

## Starten (lokal)

Voraussetzung: [Node.js](https://nodejs.org) 22 oder neuer.

```bash
npm install      # Abhängigkeiten installieren (einmalig)
npm run dev      # Entwicklungsserver → http://localhost:5173
```

Weitere Befehle:

| Befehl | Was er macht |
|---|---|
| `npm run build` | Typprüfung + Produktions-Build nach `dist/` |
| `npm run preview` | den Build lokal ansehen (inkl. Offline/Service Worker) |
| `npm test` | Unit-Tests (Vitest) |
| `npm run typecheck` | nur TypeScript-Prüfung |

## Projektstruktur

```
src/
  lib/          Datenmodell (types.ts), Datum, Formatierung, Statistik-Rechnungen
  store/        Zustand-Store (alle Daten-Actions), UI-Zustand, Speicherung (IndexedDB)
  components/   gemeinsame UI-Bausteine (Buttons, Dialoge, Popover, Icons, Rich-Text)
  layout/       Kopfleiste, Handy-Navigation, Toasts
  features/     eine Ordner je Bereich: start, plan, calendar, focus, goals, review, settings, command
  styles/       Design-Tokens (Farben etc.) und globale Stile
docs/           Spezifikation, Abweichungen, Anleitungen
```

## Daten

Alles liegt **lokal im Browser** (IndexedDB). In den Einstellungen gibt es Export/Import als JSON-Backup.
Cloud-Sync über mehrere Geräte (Supabase) und Hosting (Vercel) folgen in einem nächsten Schritt.
