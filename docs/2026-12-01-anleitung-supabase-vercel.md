# Anleitung: Life OS online bringen (Supabase + Vercel)

Dauer: ca. 20 Minuten. Du brauchst nur einen Browser und dein GitHub-Konto.

**Was macht was?**
- **Supabase** = Datenbank + Login in der Cloud. Hier liegen deine Daten, damit Laptop, iPhone und iPad dasselbe sehen.
- **Vercel** = Hosting. Nimmt den Code von GitHub, baut ihn und stellt ihn unter einer Web-Adresse online. Jeder Merge auf `main` geht automatisch live.

---

## Teil 1 – Supabase einrichten (ca. 10 Min)

1. Öffne **https://supabase.com** → **Start your project** → mit **GitHub** anmelden.
2. **New project** anlegen:
   - Name: `life-os`
   - Database Password: auf **Generate a password** klicken und im Passwort-Manager speichern (brauchst du im Alltag nicht, aber nicht verlieren)
   - Region: **Central EU (Frankfurt)**
   - Plan: **Free**
   - → **Create new project**, ca. 2 Minuten warten.
3. **Tabelle anlegen:** links **SQL Editor** → **New query**.
   Öffne im Repo die Datei `supabase/schema.sql` (auf GitHub: Datei öffnen → Kopieren-Symbol „Copy raw file“), füge alles ein und klicke **Run**.
   Erwartet: „Success. No rows returned“.
4. **E-Mail-Bestätigung ausschalten** (vereinfacht die Anmeldung, für eine private App okay):
   links **Authentication** → **Sign In / Providers** → **Email** → **Confirm email** ausschalten → **Save**.
5. **Zugangsdaten kopieren:** links **Project Settings** (Zahnrad) → **API Keys** bzw. **Data API**:
   - **Project URL** (sieht aus wie `https://abcdefgh.supabase.co`)
   - **anon public key** (bzw. „Publishable key“, beginnt mit `eyJ…` oder `sb_publishable_…`)
   Beide in einen Notizzettel kopieren. Der anon-Key darf öffentlich sein – deine Daten schützt die Row Level Security aus dem SQL-Skript.
   ⚠️ Den **service_role**/„Secret key“ **niemals** verwenden oder teilen.

## Teil 2 – Vercel verbinden (ca. 5 Min)

1. Öffne **https://vercel.com** → **Sign Up** → **Continue with GitHub**.
2. **Add New… → Project** → bei `life.os.2.0-Quest-` auf **Import** klicken.
   (Wird das Repo nicht angezeigt: „Adjust GitHub App Permissions“ → Repo freigeben.)
3. Framework Preset: **Vite** (wird automatisch erkannt). Sonst nichts ändern.
4. **Environment Variables** aufklappen und zwei Einträge anlegen:
   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | deine Project URL |
   | `VITE_SUPABASE_ANON_KEY` | dein anon/publishable key |
5. **Deploy** → nach ca. 1 Minute bekommst du eine Adresse wie `life-os-2-quest.vercel.app`.
6. Zurück in Supabase: **Authentication → URL Configuration → Site URL** = deine Vercel-Adresse (mit `https://`) → **Save**.

## Teil 3 – Konto anlegen (ca. 2 Min)

1. Vercel-Adresse am Laptop öffnen → **Einstellungen** → **Konto & Sync** → **Registrieren** → E-Mail + Passwort.
2. Danach **Registrierung für andere sperren**: Supabase → **Authentication → Sign In / Providers** → **Allow new users to sign up** ausschalten → **Save**. So kann sich niemand sonst in deiner App ein Konto anlegen.

> **Deine bisherigen Testdaten:** Die liegen im Browser unter `localhost` – das ist für den Browser eine andere Webseite als die Vercel-Adresse. Wenn du sie behalten willst: auf `localhost` in den Einstellungen **Als JSON exportieren** → auf der Vercel-Seite **Importieren** → danach anmelden.

## Teil 4 – Auf iPhone und iPad installieren

1. Vercel-Adresse in **Safari** öffnen (muss Safari sein).
2. **Teilen**-Symbol (Quadrat mit Pfeil) → **Zum Home-Bildschirm** → **Hinzufügen**.
3. App vom Home-Bildschirm öffnen → **Einstellungen → Konto & Sync** → **Anmelden**.

Auf Windows (Chrome/Edge): in der Adressleiste auf das **Installieren**-Symbol klicken → läuft dann wie eine eigene App.

## Lokal entwickeln mit Sync (optional)

Im Projektordner (PowerShell):
```powershell
copy .env.example .env.local
notepad .env.local      # URL und Key eintragen, speichern
npm.cmd run dev
```
`.env.local` wird nicht ins Repo hochgeladen (steht in `.gitignore`).

---

## Wie geht es mit Änderungen weiter?

Genau wie bisher: Du sagst, was du willst → ich baue auf einem Branch → Pull Request → dein OK → Merge.
Vercel baut danach automatisch neu, nach 1–2 Minuten ist die neue Version überall. Auf iPhone/iPad ggf. App einmal schließen und neu öffnen.

**Wann musst du selbst in Supabase etwas tun?** Nur wenn sich die Datenbankstruktur ändert. Das ist selten, weil alle Daten in einer flexiblen Tabelle liegen. Dann bekommst du ein neues SQL-Skript zum Einfügen.

## Wie funktioniert der Sync? (zum Verstehen)

- Die App speichert zuerst **lokal** (schnell, auch offline) und gleicht im Hintergrund mit Supabase ab.
- Andere Geräte bekommen Änderungen **sofort** (Realtime) bzw. beim nächsten Öffnen.
- Bearbeitest du dieselbe Aufgabe gleichzeitig auf zwei Geräten, **gewinnt die zuletzt gespeicherte Änderung**.
- Status siehst du unter **Einstellungen → Konto & Sync** (grüner Punkt = synchronisiert).
