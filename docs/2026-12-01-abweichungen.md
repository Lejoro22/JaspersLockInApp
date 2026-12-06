# Abweichungen von der Spezifikation (Version 0.1.0)

Bewusste Entscheidungen, mit Jasper abgestimmt bzw. technisch begründet

## Weggelassen (abgesprochen)
- Konto, E-Mail, Abmelden, Login – Daten liegen lokal; kommt mit Supabase-Sync
- Begleit-Apps (iPhone/Android) – stattdessen PWA („Zum Home-Bildschirm“)
- Updates-Bereich, Hilfe & Feedback (inkl. `Ctrl+Shift+F`, Roadmap/Changelog-Links)
- „Farben als Tags“, Sprache Englisch 
- Anzeigezeitzone: nur Anzeige der Browser-Zeitzone, nicht umstellbar

## Ergänzt
- Export/Import aller Daten als JSON-Backup (Einstellungen)
- Handy-Navigation unten, Kalender als Tagesansicht auf dem Handy (Erfassen per Antippen statt Ziehen)
- Start zeigt auch überfällige offene Aufgaben vergangener Tage (rotbrauner Datums-Hinweis)
- Eigenes Logo (Ring mit goldenem Fortschrittsbogen)
- Begrüßungsbildschirm beim ersten Öffnen auf einem Gerät: fragt den Namen ab (oder „Ohne Namen fortfahren“). Der Standard-Name ist leer statt „Jasper“; ob der Bildschirm schon lief, merkt sich `localStorage` pro Gerät

## Verhalten im Detail
- Kürzel `D`/`W` verschieben ab dem Datum der Aufgabe (+1 / +7 Tage), nicht ab heute
- Verschieben (Drag & Drop, `T`/`D`/`W`) ist nicht per `Ctrl+Z` rückgängig machbar
- Rückgängig nach Abschließen/Löschen einer Aufgabe mit laufendem Timer lässt den Timer weiterlaufen
- Datums-/Uhrzeitfelder sind native Browser-Felder (Format hängt von der Browser-Sprache ab)
- Tages-Zeitleiste auf Start: überlappende Einträge werden nicht nebeneinander aufgeteilt (im Kalender schon)

## Runde 2 (Feedback von Jasper, 2026-12-01)
- Start-Titel ist eine persönliche Begrüßung (Tageszeit, Wochentag, Situation); das Datum steht klein darunter
- Seitentitel in Serifenschrift (Newsreader) statt Inter
- Neues Logo: Berg mit goldenem Gipfelpunkt
- Ziel-Ordner mit eigenem Stundenziel; Stundenziel pro Ziel mit An/Aus-Schalter
- Plan zentriert heute; Spaltenbreite passt sich der Fensterbreite an (ungerade Spaltenzahl)
- Ordner werden per Menü (hoch/runter) sortiert, nicht per Drag & Drop
- „Zeit nachtragen“ bei erledigten Aufgaben hat kein Rückgängig im Toast (Eintrag im Popover löschbar)

## Runde 3 – Cloud-Sync
- Login mit E-Mail + Passwort (Supabase), Sync „local-first“ mit „neuere Änderung gewinnt“
- Ohne Supabase-Zugangsdaten läuft die App weiter rein lokal
- Abmelden behält die Daten lokal auf dem Gerät
