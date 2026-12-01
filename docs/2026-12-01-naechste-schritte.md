# Nächste Schritte

1. **App gemeinsam ansehen** (`npm install` → `npm run dev`) und Feedback sammeln.
2. **Hosting mit Vercel:** Repo in Vercel importieren → Framework „Vite“ wird erkannt → jede Änderung auf `main` geht automatisch online. `vercel.json` (SPA-Weiterleitung) ist schon vorhanden.
3. **Sync mit Supabase:** Supabase-Projekt anlegen, Login (E-Mail + Passwort) und eine Tabelle `records` (id, user_id, kind, data jsonb, updated_at, deleted) mit Row Level Security. Der Store ist vorbereitet: jeder Datensatz hat UUID, `updatedAt` und `deleted` → „last write wins“-Abgleich in `src/store/persist.ts` andocken.
4. Auf iPhone/iPad: Link in Safari öffnen → Teilen → „Zum Home-Bildschirm“.
