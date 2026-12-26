# Quellen-Prüfung: ParlDok, Pressemeldungen, Urban Data Platform (Stand 05.12.2026)

Ergänzt [quellen-bewertung.md](quellen-bewertung.md). Prüfung über Websuche und Abruf der öffentlichen Seiten, ohne eigenen Scraper-Test.

## Stand im Code (main nach PR #14)
- **Urban Data Platform:** nur indirekt. Baustellen und B-Pläne kommen über `api.hamburg.de/datasets/v1` (OGC API des LGV, Teil der UDP-Infrastruktur). SensorThings/Echtzeit (`iot.hamburg.de`) nicht genutzt.
- **ParlDok Bürgerschaft:** nicht genutzt. Abgeordnete aus Wikipedia, Positionen aus ZDFheute. Keine Landes-Drucksachen in der App.
- **Pressemeldungen:** kein laufender Abruf. Nur eine Senatsmeldung fest eingebaut (Haushaltsentwurf 2027/28).

## Bewertung

| Quelle | Was drin ist | Zugang | Richtigkeit | Aufwand | Empfehlung |
|---|---|---|---|---|---|
| **Vorläufige Beschlussprotokolle der Bürgerschaft** (hamburgische-buergerschaft.de/recherche-info/protokolle) | Je Drucksache das Ergebnis mit Fraktionen, z. B. „mit den Stimmen von SPD, GRÜNEN, CDU und Linken gegen die Stimmen der AfD angenommen“; Drucksachen-Nummern im Text | PDF, ab dem Tag nach der Sitzung, nur die letzten 5 Sitzungen auf der Seite (ältere über Suche/Blob-URLs). Kein RSS | Hoch (amtlich) | Mittel: PDF-Text parsen, Tabellenlayout | **Ja, zuerst** (umgesetzt in PR #16). Einzige Quelle für „Entschieden“ auf Landesebene und für Abstimmungsverhalten je Fraktion |
| **ParlDok** (buergerschaft-hh.de/parldok) | Drucksachen (Antragstext mit Petitum), Anfragen, Senatsmitteilungen, Beratungsverlauf | Keine API, kein Export bekannt. Stabile Dokument-URLs `/parldok/dokument/{WP}/art/Drucksache/num/{Nr}`. Suchformular `/parldok/formalkriterien`. Abruf aus unserer Arbeitsumgebung scheitert (Serverfehler, evtl. Bot-Schutz) | Hoch (amtlich) | Hoch: Scraping, Pflege bei Layoutwechsel | **Ja, nötig für Inhalt der Beschlüsse** (siehe Darstellung). OKF-Projekt *dokukratie* (GPL-3.0) als Vorlage. Vorher Bürgerschaftskanzlei nach Export/Feed fragen |
| **Pressemeldungen des Senats** (hamburg.de/…/pressemeldungen-des-senats) | ~10.700 Meldungen aller Behörden: Titel, Teaser, Datum, Link mit numerischer ID | HTML-Liste, kein RSS/Atom gefunden, Blättern ohne sichtbare URL-Parameter | Hoch für „der Senat hat beschlossen“, aber Eigendarstellung | Mittel: HTML-Scraping, Ortsbezug nur per Text | **Eingeschränkt.** Gut als frühes Signal für Senatsbeschlüsse und für Steuergeld. Immer als „Der Senat meldet“ mit Link |
| **Pressemeldungen der Bezirke** (hamburg.de, Presseservice) | Bezirksamts-Meldungen (Baustellen, Parks, Beteiligung) | wie Senat | Hoch (Eigendarstellung) | Mittel | Prüfen: lokal relevanter als Senatsmeldungen |
| **Pressemitteilungen/Nachrichten der Bürgerschaft** | Präsidium, Veranstaltungen, Sitzungsvorschau | HTML, kein RSS | Hoch | Gering, aber wenig Inhalt | **Nein.** Beschlussprotokolle sind besser |
| **Urban Data Platform: SensorThings** (`iot.hamburg.de/v1.1`, auch MQTT) | Echtzeit: Verkehr, Ampeln, Ladesäulen, Parken u. a. | Offene, dokumentierte OGC-API | Hoch | Gering | **Später/optional.** Kein Demokratie-Bezug |
| **Urban Data Platform: weitere OGC-Datensätze** (`api.hamburg.de/datasets/v1`) | FNP-/LaPro-Änderungen, Radrouten, Wahlbezirke, Stadtteilprofile | Bereits genutzte API | Hoch | Gering | Siehe Abschnitt B/C in quellen-bewertung.md |

## Korrektur zu quellen-bewertung.md
- Dort steht „Presse … nur für Einordnung, nie als Faktenbasis“. Präzisierung: Für **eigene Beschlüsse des Senats** sind Senatsmeldungen eine Primärquelle für die Tatsache des Beschlusses, aber nicht für Bewertungen darin. Journalistische Presse bleibt bei „nur Einordnung“.
- Neu: Die vorläufigen Beschlussprotokolle sind die beste Landesquelle für Abstimmungen.

## Beschlussprotokolle: Aufbau, Kosten, Auslesen

### Aufbau (geprüft an Sitzungen 29, 32, 33)
- Tabelle TOP | Drucksache | Inhalt | Ergebnis; Spaltenpositionen unterscheiden sich je Protokoll.
- Ergebnisse formelhaft: „einstimmig angenommen“, „mehrheitlich mit den Stimmen der … gegen die Stimmen der … angenommen/abgelehnt“, „bei Enthaltung der …“, „überwiesen an …“, „Kenntnisnahme“, „zurückgenommen“, „in namentlicher Abstimmung“, „gewählt/nicht gewählt“, „Entlastung erteilt“.
- **Achtung Lesart:** Bei „abgelehnt“ stehen die Fraktionen vorn, die die Ablehnung getragen haben, also **gegen** den Antrag stimmten. Wird beim Einlesen umgedreht; gespeichert wird immer dafür/dagegen zum Antrag selbst.
- Ausschussberichte: getrennte Ergebnisse für den Bericht und für jede behandelte Drucksache (zeilengleich ausgerichtet).
- Einzelne Abgeordnete erscheinen gelegentlich („gegen die Stimmen der Linken und des Abg. Risch“, „der Abg. … hat an den Abstimmungen nicht teilgenommen“).
- Ergebnis Parser (PR #16): 281 Ergebnisse, 280 verstanden, nur feste Regeln.

### Was die Protokolle nicht hergeben
- **Stimmenzahlen:** Handzeichen, keine Zählung. **Entscheidung: keine „rechnerische Mehrheit“ aus Sitzzahlen anzeigen.**
- **Inhalt des Beschlusses:** Das Protokoll enthält nur den Titel. Was beschlossen wurde (Petitum, nummerierte Ziffern), steht nur in der Drucksache in ParlDok.

### Darstellung in der App (vereinbart 05.12.2026)
- Pro Beschluss: welche Fraktionen dafür, dagegen oder enthalten; „einstimmig“ wo so protokolliert. Feste Reihenfolge der Fraktionen.
- **Neutral schwarz/weiß** (dafür = gefüllt, dagegen = umrandet, enthalten = gestrichelt), kein Grün/Rot.
- Einzelne Abgeordnete nur, wo das Protokoll sie nennt, mit Quelle.
- **Inhalt zusammenfassen** („Worum geht's“, „Was sich ändern soll“) aus der Drucksache (ParlDok), KI-Entwurf nur aus dem Text.
- **Getrennte Abstimmungen:** keine „Ziffer 1c“ zeigen. Jede Ziffer in Klartext aus dem Petitum („Teil: S-Bahn-Ersatzverkehr abstimmen“). Ohne Drucksache nur „In Teilen unterschiedlich abgestimmt“ plus Link.
- **Projekte-Screen:** Bürgerschaftsbeschlüsse erscheinen dort. Filter „Hamburg“ zeigt alle; „Bezirk“/„Nähe“ die, die Bezirk/Stadtteil/Straße nennen.
- **Parteien-Seite:** pro Thema alle Fraktionen je Beschluss nebeneinander, zusätzlich Möglichkeit, eine Fraktion auszuwählen und nur deren Abstimmungen zu sehen.

### Laufende Kosten
- ~22 Protokolle/Jahr, ~1.200 Ergebnisse/Jahr. Speicher < 20 MB/Jahr. Läuft im bestehenden Cron → keine Zusatzkosten.
- KI für Zusammenfassungen der Drucksachen: wenige Euro pro Jahr.
- Entscheidender Kostenblock: Entwicklung und Pflege (Pflege ca. 1–2 h/Monat).

### Vorgehen (Stand)
1. ✅ Archivieren und Auslesen der Protokolle (PR #16), Überwachung: Fehler in ops.source_runs unter 90 % verstanden.
2. Drucksachen aus ParlDok holen (Zugriff vom Server testen), Petitum und Ziffern extrahieren, KI-Zusammenfassung.
3. Darstellung in Projekte, Detail-Screen, Parteien-Seite.
4. Ältere Protokolle der 23. WP (Sitzungen 1–28) einmalig nachladen.

## Offene Punkte
- ParlDok-Zugriff vom Server (Vercel) testen; Bot-Schutz/Nutzungsbedingungen klären.
- Hamburg.de-Pressemeldungen: Paginierung/versteckte Such-API ermitteln; robots.txt prüfen.
- Lizenz: amtliche Werke (§ 5 UrhG) bei Protokollen/Drucksachen unkritisch; Pressetexte nur kurz paraphrasieren und verlinken.
