# life.os – Web-App: Vollständige Beschreibung

> Stand: 01.12.2026 · Web-App
> Erkundet im Dunkel-Design, Sprache Deutsch, Fensterbreite ca. 1085 px.
> Alle Farb- und Schriftwerte stammen direkt aus dem CSS der Seite (nicht geschätzt).

---

## 1. Was ist life.os?

life.os ist eine **Zeit- und Fokus-App**, die Aufgaben an übergeordnete **Ziele** koppelt.
Grundidee: Jede gearbeitete Stunde zahlt auf ein Ziel ein. Der Slogan auf der Ziele-Seite lautet: „Gib deiner Zeit einen Sinn. Schaffe Raum für das, was als Nächstes kommt.“

Kernkonzepte:
- **Ziel** = langfristiges Vorhaben (z. B. „Marathon laufen“), hat Farbe, Symbol und Beschreibung
- **Aufgabe** = konkreter Schritt, optional einem Ziel zugeordnet, hat Datum, Wiederholung und erfasste Zeit
- **Sonstiges** = Aufgaben ohne Ziel
- **Zeiterfassung** über einen Timer pro Aufgabe oder manuell im Kalender
- **Wochenziel** in Ziel-Stunden (Standard 20 h), wird im Rückblick ausgewertet

---

## 2. Design-System

### 2.1 Schrift
| Verwendung | Schrift | Größe / Gewicht | Besonderheit |
|---|---|---|---|
| Grundschrift überall | **Inter** (Fallback: ui-sans-serif, system-ui, -apple-system, Segoe UI) | – | – |
| Monospace (Tastenkürzel-Badges) | ui-monospace, SFMono, Menlo, Consolas | ca. 10–11 px | in kleinen Kästchen |
| Seitentitel (z. B. „Dienstag, 1. Dezember“) | Inter | **31 px / 400** | Laufweite −0,014 em (leicht enger) |
| Navigation aktiv / inaktiv | Inter | 13,5 px / 500 bzw. 400 | aktiv: helle Schrift + Pill-Hintergrund |
| Abschnittsüberschriften („ZIEL-AUFGABEN“, „SONSTIGES“) | Inter | **12 px / 500** | **GROSSBUCHSTABEN**, Laufweite ca. 0,085 em, graue Farbe |
| Aufgabentitel | Inter | 13 px / 400 | weiß |
| Ziel-Chips in Aufgaben | Inter | 10 px / 400 | grau, Pill-Form |
| Kleine Metadaten (Uhrzeiten, „0h diese Woche“) | Inter | 11 px / 400 | grau |
| Fokus-Timer „0:00“ | Inter | **140 px / 500** | Laufweite −3,5 px, **tabellarische Ziffern** (springen nicht) |
| Fokus-Aufgabentitel | Inter | 23 px / 400 | – |
| Buttons (z. B. „Starten“) | Inter | 15 px / 500 | Radius 5 px |

→ Eine einzige Schriftfamilie. Hierarchie entsteht nur über Größe, Gewicht, Farbe und Großbuchstaben.

### 2.2 Farben – Dunkel-Design (Standard)
**Flächen (von dunkel nach hell):**
| Token | Hex | Einsatz |
|---|---|---|
| canvas | `#09090b` | äußerster Seitenhintergrund |
| bg | `#0e0e10` | Grundhintergrund |
| focus-bg | `#0b0b0d` | Fokus-Ansicht |
| surface | `#151517` | Karten, aktiver Nav-Tab, Chips |
| elevated | `#1c1c20` | Hover, Avatar, Popover, Kacheln |
| overlay | `#232329` | Dialoge, Scroll-Thumb beim Hover |

**Text:**
| Token | Hex | Einsatz |
|---|---|---|
| ink | `#f4f4f5` | Haupttext (fast weiß) |
| ink-2 | `#9b9ba3` | sekundär (Chips, Buttons ohne Füllung) |
| ink-3 | `#93939b` | Abschnittsüberschriften, inaktive Navigation |
| ink-4 | `#8b8b93` | Metadaten, Uhrzeiten |

**Linien:** weiß mit Transparenz: `#ffffff12` (normal), `#ffffff1f` (stark), `#ffffff0a` (sehr fein).

**Akzent (Gold/Bernstein):**
| Token | Hex | Einsatz |
|---|---|---|
| accent / primary | **`#f2b85c`** | Primär-Buttons, „heute“-Markierung, Diagrammbalken, Jetzt-Linie |
| accent-hi | `#f8c87a` | Hover |
| accent-press | `#e0a644` | gedrückt |
| accent-fg | `#100c04` | Text auf goldenem Button (fast schwarz) |
| accent-dim / today-wash | `#f2b85c1f` | goldener Schleier auf dem heutigen Tag, Textauswahl |
| accent-line | `#f2b85c66` | Fokus-Ring (2 px Abstand + 1,5 px goldene Linie) |

**Status:**
| Token | Hex | Einsatz |
|---|---|---|
| pos | `#74b58c` | Erfolg (z. B. „Abgeschlossen“-Badge) |
| neg | `#c98a7c` | Löschen / Abmelden (gedämpftes Rotbraun) |
| neg-hover-ink | `#dd9888` | Löschen beim Hover |
| scrim | `#00000080` | Abdunklung hinter Dialogen (50 % Schwarz) |

**Ziel-Farbpalette (10 Farben + eigene Farbe):**
| Nr. | Hex | Farbe |
|---|---|---|
| q-1 | `#e3686a` | Rot |
| q-2 | `#e2895a` | Orange |
| q-3 | `#aac75a` | Limettengrün |
| q-4 | `#5cc185` | Grün (Standard bei neuem Ziel) |
| q-5 | `#3ebfae` | Türkis |
| q-6 | `#49b0d6` | Hellblau |
| q-7 | `#6090ea` | Blau |
| q-8 | `#8385e8` | Indigo |
| q-9 | `#ad7ae2` | Violett |
| q-10 | `#d973bf` | Pink |
| + | – | Eigene Farbe (Picker) |

### 2.3 Farben – Hell-Design (zum Vergleich)
Warmes Papier statt Weiß: canvas `#f2efea`, bg `#f5f3ef`, surface `#ffffff`, elevated `#ebe8e2`, Text `#1b1715`/`#4b4743`/`#6b6662`, Akzent wird **dunkel** `#312b19`, pos `#2c7448`, neg `#a43a39`.

### 2.4 Formen, Schatten, Effekte
- **Eckenradien:** 5 px (Buttons, klein), 8 px (Inputs/Karten), 12 px (Panels), 16 px (große Dialoge)
- **Schatten:** sehr dezent; Karten: 1 px + 6 px weicher Schatten, beim Hover tiefer (8 px/20 px); Overlays: großer weicher Schatten (16 px/48 px)
- **Erledigte Aufgaben:** Deckkraft 0,55, Titel durchgestrichen; vergangene Zeit im Kalender: 0,6
- **Schraffur:** erfasste Zeitblöcke im Kalender sind diagonal gestreift (12 % Grundfarbe, 34 % Streifen in Ziel-Farbe)
- **Ziel-Farbkante:** Aufgabenkarten haben links einen 3 px breiten senkrechten Streifen in der Ziel-Farbe; Ziel-Kacheln haben oben einen Farbverlauf-Strich (60 % → transparent)
- **Laufender Timer:** Karte bekommt einen goldenen Rahmen + leuchtenden goldenen Lichtstreifen an der Oberkante
- **Toasts:** helle, fast weiße Pill unten mittig, z. B. „Aufgabe gelöscht | **Rückgängig** `Ctrl+Z`“
- **Barrierefreiheit:** Option „Bewegung reduzieren“, die Systemeinstellung wird immer berücksichtigt

### 2.5 Gesamteindruck
Sehr dunkles, minimalistisches UI im Stil moderner Produktivitäts-Tools. Fast nur Graustufen, **ein** warmer Goldakzent, Ziel-Farben nur als kleine Punkte und Kanten. Viel Leerraum, kleine Schrift, keine Icons in der Navigation.

---

## 3. Globales Layout (auf jeder Seite)

### 3.1 Kopfleiste (oben, ca. 55 px hoch, feine Linie darunter)
- **Links:** Logo = dünner Kreis (Ring) mit kleinem **goldenem Punkt** oben (wie ein Fortschrittsring), führt zu Start
- **Daneben:** Navigation als Text-Tabs: **Start · Plan · Kalender · Fokus · Ziele · Rückblick**
  - aktiver Tab: weiße Schrift (500) auf `#151517`-Pill mit abgerundeten Ecken
  - inaktiv: grau `#93939b`, ohne Hintergrund
- **Rechts:** Suchfeld „Suchen oder wechseln…“ mit Lupe und Badge `Ctrl+K`, dahinter ein runder **Avatar** mit Initiale des Nutzers auf `#1c1c20`

### 3.2 Unten rechts (schwebend)
- Runder Button mit Sprechblasen-Icon → **Hilfe & Feedback**-Panel (siehe Kap. 11)

### 3.3 Ladebildschirm
Beim Neuladen zentriert: Logo + App-Name, darunter App-Name und grau „Dein Arbeitsbereich wird geöffnet…“.

---

## 4. Start (`/`, Kürzel **H**)

**Layout:** zweispaltig, links Aufgaben (ca. 55 %), rechts Tages-Zeitleiste (ca. 40 %).

### 4.1 Kopfbereich
- Links groß: aktuelles Datum, z. B. „**Dienstag, 1. Dezember**“ (31 px)
- Rechts: Stundenanzeige „**0** h heute“ (große Zahl + kleine Einheit) und daneben ein dünner **Fortschrittsbalken** mit „0h diese Woche“ (Tooltip: „Ziel-Stunden – heute und diese Woche“)

### 4.2 Abschnitt „ZIEL-AUFGABEN“
- Rechts neben der Überschrift: **Filter-Button** (Trichter-Icon) → Dropdown „Alle Ziele“ + Liste aller Ziele mit Farbpunkt
- **Eingabefeld** „Ziel-Aufgabe hinzufügen…“ mit Segment-Umschalter rechts im Feld: **⤒ Oben | ⤓ Unten** (bestimmt, wo neue Aufgaben einsortiert werden)
- **Besonderheit beim Anlegen:** Nach Enter hängt das Feld automatisch „ #“ an und öffnet ein Dropdown mit allen Zielen. Man wählt direkt das Ziel aus (Hashtag-Syntax).
- **Aufgabenkarte** (`#151517`, Radius 8 px, links farbiger Ziel-Streifen):
  - Zeile 1: Titel (klickbar → Titel direkt bearbeiten)
  - Zeile 2: runder **Abhaken-Kreis** (✓) · **Ziel-Chip** (Farbpunkt + Name, Klick → Ziel ändern) · **▶ Timer starten** · ggf. erfasste Zeit (z. B. „0:01“)
  - Beim Hover oben rechts **„···“** → Aufgaben-Popover (siehe 4.5)
- **Laufender Timer:** goldener Rahmen + Glanzlinie oben, Zeit zählt hoch, ▶ wird zu **⏸**; in der Zeitleiste rechts wächst live ein goldener Balken
- **Erledigte Aufgaben:** roter oder grüner gefüllter Haken in Ziel-Farbe, Titel durchgestrichen, gedimmt. Mehrere erledigte werden **gestapelt** angezeigt, mit „**Alle anzeigen ⌄**“ bzw. „**Einklappen ⌃**“

### 4.3 Abschnitt „SONSTIGES“
- Überschrift mit feiner Linie bis zum **Augen-Button** rechts (Tooltip „Aufgaben ohne Ziel ausblenden (V)“); ausgeblendet = durchgestrichenes Auge
- Eingabefeld „Aufgabe hinzufügen…“ mit Oben/Unten-Umschalter
- Karten wie oben, aber Chip „Ziel hinzufügen“ (grauer Punkt) statt Ziel

### 4.4 Tages-Zeitleiste (rechte Spalte)
- Vertikale Stundenachse (z. B. 4:00–23:00, scrollbar), heutiger Tag mit **goldbraunem Schleier**
- **Jetzt-Linie:** goldene horizontale Linie mit Punkt am linken Ende
- Erfasste Zeit = schraffierte Blöcke in Ziel-Farbe mit Titel; erledigte Aufgaben als kleine ✓-Marker am rechten Rand

### 4.5 Aufgaben-Popover („···“)
Öffnet sich rechts neben der Karte (dunkles Panel, Radius 12 px):
1. **Titel**-Eingabefeld (goldener Fokus-Rahmen)
2. **DATUM** – Datumsfeld mit Kalender-Icon (z. B. „1. Dez. 2026“)
3. **WIEDERHOLEN** – „⟳ Keine Wiederholung ›“ → öffnet den Dialog **Wiederholen**:
   - Intervall: Zahl (Stepper) + Einheit **Tag / Woche / Monat / Jahr**
   - Anheften: **Nicht angeheftet / Oben / Unten**
   - Beginn: Datum
   - Ende: **Nie / An einem Datum**
   - Zeitzone (z. B. Europe/Berlin)
   - Buttons: Abbrechen · **Speichern** (gold)
4. **ZIEL** – Liste: Kein Ziel + alle Ziele (Farbpunkt), aktive mit ✓
5. **ERFASSTE ZEIT** – Summe („0h insgesamt“) + Liste einzelner Einträge (Datum, „14:41:02 – 14:41:12“)
6. **🗑 Aufgabe löschen** (rotbraun)
7. Statuszeile „Gespeichert“ (Autosave, kein Speichern-Button nötig)

---

## 5. Plan (`/plan`, Kürzel **P**) – „Woche planen“

- **Titel** „Woche planen“ + **Filter-Button** (Ziele)
- Rechts: Monatsanzeige „Dezember 2026“ · Button **Heute** (springt zum heutigen Tag) · **⟳ Wiederkehrende Aufgaben** (Dialog mit Liste aller Serien, leer: „Keine wiederkehrenden Aufgaben“) · **Augen-Button** (Sonstiges ein/aus)
- **Tagesspalten** nebeneinander, **horizontal scrollbar** (unten ein Scrollbalken), auch vergangene Tage sichtbar
  - Spaltenkopf: „Di **1**“; heute: Zahl in Gold + **goldene Unterstreichung**
  - pro Spalte ein Eingabefeld „Aufgabe hinzufügen…“ mit ⤒/⤓
  - Aufgaben ohne Ziel landen in einer einklappbaren Gruppe „› **Sonstiges** 1“
- **Drag & Drop:** Aufgaben lassen sich zwischen Tagen ziehen (getestet: Do → Fr funktioniert, Datum ändert sich automatisch)
- Spaltenbreite über **Planlayout** einstellbar: Kompakt · Standard · Komfortabel · Breit · Extra breit

---

## 6. Kalender (`/calendar`, Kürzel **C**)

- **Titel** „Kalender“ · **‹ 30. Nov. – 6. Dez. ›** (Wochen blättern) · Button **„📅 Diese Woche“** (ausgegraut, wenn man schon in der aktuellen Woche ist) · Button **Arbeit erfassen**
- Rechts: „**0h** / 20h Ziel-Zeit“ + Fortschrittsbalken (goldener Punkt = Fortschritt)
- **Wochenraster** Mo–So, jede Spalte mit Tagessumme („1,8h“), heutige Spalte goldbraun hinterlegt, Jetzt-Linie über alle Tage
- **Zeit erfassen durch Ziehen:** in einer vergangenen Zeitspanne mit der Maus nach unten ziehen → Dialog „Arbeit erfassen“ mit vorausgefüllter Start-/Endzeit (in der Zukunft geht es nicht)
- **Dialog „Arbeit erfassen“:**
  - AUFGABE: „Aufgabe suchen oder erstellen…“ (Suche in bestehenden Aufgaben oder „„X“ erstellen – Neue erledigte Aufgabe“)
  - DATUM · BEGINN · ENDE
  - ZIEL-Chip (Dropdown)
  - Abbrechen · **Arbeit erfassen** (gold)
- **Zeitblock anklicken** → „Zeiteintrag bearbeiten“: Aufgabe (Dropdown + ↗ öffnen), Ziel als Chips, Datum, Zeit von–bis, Checkbox „Endet an einem anderen Tag“, „Dauer 1,8h“, Buttons **Löschen** (rot) · Abbrechen · **Speichern**

---

## 7. Fokus (`/focus`, Kürzel **F**)

Ablenkungsfreier Vollbild-Timer für die **oberste offene Aufgabe** (oder die gerade laufende).
- Mitte, von oben nach unten:
  - Ziel-Chip (Farbpunkt + Name, Pill mit feinem Rand)
  - Aufgabentitel (23 px)
  - **riesiger Timer „0:00“** (140 px, tabellarische Ziffern)
  - Status „PAUSIERT“ (12 px, Großbuchstaben, grau)
  - Buttons: **▶ Starten** (gold, 15 px) · **✓ Abschließen** (grau, ohne Hintergrund)
- **Immersiver Modus:** Nach Scrollen bzw. Mausbewegung verschwindet die Navigation. Oben links erscheint ein **← Zurück**-Pfeil, oben rechts „● FOKUS · ZIELNAME“ in Großbuchstaben.
- **Notizen:** Unter den Buttons liegt ein unsichtbares **Beschreibungsfeld**. Beim Hover erscheint eine Formatierungsleiste: Text/Überschrift 1–3/Zitat/Codeblock · **B** · *I* · ~~S~~ · `</>` · Link · Aufzählung · nummerierte Liste · Checkliste · Trennlinie · ↗ (erweitern)
- Kürzel: **Leertaste** = Start/Pause, **Ctrl+Enter** = Abschließen, **Esc** = zurück zum Start

---

## 8. Ziele (`/ziele`, Kürzel **Q**)

- **Titel** „Ziele“ + Untertitel „Gib deiner Zeit einen Sinn…“ · rechts Button **＋ Neues Ziel** (gold)
- **Statistik-Leiste** (3 Felder in einer Karte): Ziel-Stunden · insgesamt | In Arbeit (z. B. „03“, zweistellig) | 🏆 Abgeschlossene Ziele („00“)
- **Tabs:** „**Aktiv · 3**“ | „Abgeschlossen · 0“ (Segment-Control); rechts ein Spruch („Kleine Schritte. Bedeutende Ergebnisse.“ bzw. „Meilensteine, die bleiben.“)
- Hinweis: „Klicke auf ein Ziel, um es zu bearbeiten oder abzuschließen. Ziehe es, um die Reihenfolge zu ändern.“ → **Drag & Drop zum Sortieren**
- **Ziel-Kachel** (3 pro Reihe): Symbol in Ziel-Farbe auf dunklem Quadrat · Name (fett) · große Zahl „1,8h“ + „DIESE WOCHE“ · kleine **Sparkline** in Ziel-Farbe + „1,8h insgesamt“ / „noch keine Zeit“ · farbiger Strich an der Oberkante
- Letzte Kachel: gestrichelter Rahmen „＋ Neues Ziel“

### Dialog „Neues Ziel“ / „Ziel bearbeiten“
- Links: **Symbol-Button** + großes Namensfeld (Platzhalter „z. B. das MVP veröffentlichen“), darunter **Rich-Text-Beschreibung** (gleiche Toolbar wie bei Fokus)
- Rechts (dunklere Spalte): **FARBE** – 10 Farbkreise + „＋“ für eine eigene Farbe; die gewählte Farbe bekommt einen goldenen Ring
- **Symbol-Auswahl** „Ziel-Symbol auswählen – Gib deinem Ziel ein Gesicht.“:
  - Tab **Symbole:** Rakete, Laufen, Buch, Video, Zielscheibe, Flamme, Pokal, Funkeln (Linien-Icons in Ziel-Farbe)
  - Tab **Emoji:** Freitextfeld + „Übernehmen“, Kategorien Beliebt · Arbeit · Kreativ · Wohlbefinden · Leben
- Bearbeiten-Modus: Autosave („Gespeichert“), Buttons **✓ Ziel abschließen** / **⟲ Ziel wieder öffnen** und **🗑 Löschen**
- **Abschließen:** Feier-Banner mit Pokal und goldenem Verlauf: „ZIEL ABGESCHLOSSEN – Name – 0h voller Einsatz und Fortschritt. Halte kurz inne. Du hast es geschafft. → Abgeschlossene Ziele ansehen“ + Toast mit „Rückgängig“
- **Abgeschlossen-Tab:** „🏆 Sieh, wie weit du gekommen bist.“ Die Kacheln zeigen die Gesamtstunden und ein grünes Badge „✓ Abgeschlossen“. Ist die Liste leer, erscheint ein Hinweis mit Pokal: „Hier finden deine Meilensteine ihren Platz“

---

## 9. Rückblick (`/weekly-review`, Kürzel **R**) – „Wochenrückblick“

- Titel + Untertitel „Wie viel deiner Woche deine Ziele vorangebracht hat.“ · rechts **‹ 30. Nov. – 6. Dez. ›** + „Diese Woche“
- **3 KPI-Karten:**
  - ZIEL-STUNDEN: „**1,8h** / 20h“ (Zahl in Gold) + „9 % des Ziels“
  - TAGESDURCHSCHNITT: „55m“
  - ZIEL-ARBEIT UND SONSTIGES: „100 %“
- **ZIEL-STUNDEN · PRO TAG:** Säulendiagramm Mo–So, goldene Säulen, Wert über der Säule, heute in Gold beschriftet
- **STUNDEN NACH ZIEL:** Liste mit Farbpunkt, Name, Balken in Ziel-Farbe, Wert („1,8h“, „<1m“)
- **ZIEL-ARBEIT UND SONSTIGES:** gestapelter Balken (Gold = Ziel-Arbeit, dunkel = Sonstiges) + Legende
- **ZIEL-STUNDEN · LETZTE WOCHEN:** Säulen pro Woche, rechts „Durchschnitt über 1 Woche **1,8h** /Woche“, aktuelle Woche mit Label „Bisher“ in Gold

---

## 10. Befehlsleiste (Ctrl+K / Klick auf „Suchen oder wechseln…“)

Zentriertes Overlay mit Suchfeld „Befehl eingeben oder suchen…“ und `esc`-Badge. Gruppen:
- **AKTIONEN:** Neue Aufgabe `N` · Wiederkehrende Aufgaben · Sonstige Aufgaben ein-/ausblenden `V` · Neues Ziel · Tastenkürzel `?` · Design wechseln · Planlayout ändern ›
- **HILFE & FEEDBACK:** Feedback & Abstimmungen · Roadmap · Änderungsprotokoll – Neuigkeiten (alle „Browser“ = externer Link) · Funktionswunsch einreichen · Fehler melden · Nachrichten / Support-Postfach
- **GEHE ZU:** Start `H` · Plan `P` · Kalender `C` · Fokus `F` · Ziele `Q` · Wochenrückblick `R` · Einstellungen `Ctrl+,`
- **ZIELE:** alle Ziele direkt anspringen
- Untermenüs mit Breadcrumb („‹ Befehlsleiste › Planlayout“)

---

## 11. Tastenkürzel (komplette Übersicht, `?` drücken)

| Bereich | Taste | Funktion |
|---|---|---|
| Navigation | `Tab` / `Shift+Tab` | Ansichten wechseln / zurück |
| | `H` `P` `C` `Q` `R` | Start, Plan, Kalender, Ziele, Rückblick |
| | `Ctrl+,` | Einstellungen |
| Aufgaben | `N` | Neue Aufgabe |
| | `V` | Sonstige Aufgaben ein-/ausblenden |
| Fokus | `F` | Fokusansicht |
| | `Leertaste` | Starten / pausieren |
| | `Ctrl+Enter` | Abschließen |
| | `Esc` | Zurück zum Start |
| Aufgabe **unter dem Mauszeiger** | `Leertaste` | Timer starten / pausieren |
| | `X` | Abschließen / wieder öffnen |
| | `T` | Auf heute verschieben |
| | `D` | Auf nächsten Tag verschieben |
| | `W` | Auf nächste Woche verschieben |
| | `Ctrl+Backspace` | Löschen |
| Ansicht | `Ctrl+K` | Befehlsleiste |
| | `Ctrl+Shift+F` | Hilfe & Feedback |
| | `?` | Tastenkürzel-Übersicht |
| Global | `Ctrl+Z` | Rückgängig (nach Löschen/Abschließen) |

---

## 12. Profilmenü & Einstellungen

### Profilmenü (Avatar oben rechts)
Name + E-Mail-Adresse · ⚙ Einstellungen `Ctrl+,` · ☀ Helles Design · ⌨ Tastenkürzel `?` · ⇥ **Abmelden** (rotbraun)

### Einstellungen (`/settings`), zweispaltig
**Links:**
- KONTO: Karte mit Avatar (Stift-Icon = Bild ändern), Name (Stift = umbenennen), E-Mail · Button **Abmelden**
- BARRIEREFREIHEIT: Bewegung reduzieren (Toggle)
- UPDATES: Versionsnummer, Build-ID, „Web-App“ + **Nach Updates suchen**
- OFFLINE-ZUGRIFF: Die App funktioniert offline im Browser und synchronisiert, sobald man wieder online ist
- BEGLEIT-APPS: iPhone- und Android-Begleit-App (Beta), jeweils mit Download-Link

**Rechts – PRÄFERENZEN:**
| Einstellung | Optionen |
|---|---|
| Sprache | English / Deutsch |
| Wochenziel | Zahl (Standard 20h) |
| Stundenformat | **1,5h** / 1h 30m |
| Uhrzeitformat | 12 Stunden / **24 Stunden** |
| Farben als Tags | Toggle – Farben benennen und zwischen Zielen teilen; der Filter gruppiert dann nach Tags |
| Darstellung | **Dunkel** / Hell / System |
| Anzeigezeitzone | Automatisch · Europe/Berlin (Dropdown) |
| Planlayout | Kompakt / **Standard** / Komfortabel / Breit / Extra breit |
| Oberflächengröße | **100 %** / 110 % / 125 % / 150 % |

UI-Muster: Segment-Controls (aktive Option auf hellerem Grau, fett), Toggles (grau, rund), Dropdowns mit Rahmen.

---

## 13. Hilfe & Feedback (Button unten rechts, `Ctrl+Shift+F`)
Panel unten rechts: „Hilfe & Feedback – Wie können wir helfen?“
- ✧ **Funktion vorschlagen** – Teile eine Idee, die life.os besser macht.
- 🐞 **Fehler melden** – Sag uns, was nicht funktioniert.
- 💬 **Nachrichten** – Lies Antworten oder sende uns eine Nachricht.
Technisch über ein externes Feedback-Tool eingebunden.

---

## 14. Wiederkehrende UI-Muster (für Nachbau / Inspiration)
- **Autosave** überall („Gespeichert“) statt Speichern-Buttons in Popovers
- **Toast mit Rückgängig** + `Ctrl+Z` statt Bestätigungsdialogen beim Löschen
- **Keyboard-first:** fast alles per Einzeltaste erreichbar; Aufgaben-Kürzel wirken auf das Element **unter der Maus**
- **Chips** (Pill, 10 px, Farbpunkt) für Zuordnungen, direkt anklickbar
- **Abschnittsüberschriften** klein, grau, in Großbuchstaben mit weiter Laufweite
- **Zahlen groß, Einheit klein** („**0** h heute“, „**1,8h** / 20h“)
- **Ein Akzent** (Gold) für Primäraktionen, „heute“, „jetzt“ und Fortschritt; Ziel-Farben nur sparsam
- **Gamification light:** Feier-Banner beim Abschließen, Sprüche, Trophäen-Icons

---

## 15. Kurzfazit
- life.os = Aufgaben-, Timer- und Zeiterfassungs-App, um Ziele herum gebaut, mit Wochenziel in Stunden
- 6 Bereiche: Start (heute), Plan (Woche, Drag & Drop), Kalender (Zeitblöcke), Fokus (Vollbild-Timer), Ziele, Rückblick (Statistiken)
- Design: fast schwarz (`#09090b`–`#232329`), Schrift **Inter**, ein Goldakzent **`#f2b85c`**, 10 Ziel-Farben
- Stark auf Tastatur ausgelegt (`Ctrl+K`, Einzeltasten), Autosave, Rückgängig-Toasts
