# Abweichungen von der Spezifikation (Version 0.1.0)

Bewusste Entscheidungen, mit Jasper abgestimmt bzw. technisch begründet.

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

## Verhalten im Detail
- Kürzel `D`/`W` verschieben ab dem Datum der Aufgabe (+1 / +7 Tage), nicht ab heute
- Verschieben (Drag & Drop, `T`/`D`/`W`) ist nicht per `Ctrl+Z` rückgängig machbar
- Rückgängig nach Abschließen/Löschen einer Aufgabe mit laufendem Timer lässt den Timer weiterlaufen
- Datums-/Uhrzeitfelder sind native Browser-Felder (Format hängt von der Browser-Sprache ab)
- Tages-Zeitleiste auf Start: überlappende Einträge werden nicht nebeneinander aufgeteilt (im Kalender schon)
