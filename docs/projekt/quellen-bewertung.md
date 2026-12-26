# Quellen-Bewertung Bürgerkompass (Stand 21.11.2026)

Bewertung aus Code-Lektüre (Projektkopie des Repos) und Prüfung der Schnittstellen-Beschreibungen, ohne Live-Datentest.
Nutzbarkeit = Zugang, Stabilität, Lizenz. Richtigkeit = amtlich, aktuell, keine verfälschenden Heuristiken.

## Grundsätze für Glaubwürdigkeit
1. Rangfolge: Primärquelle (die Stelle, die entscheidet oder es selbst sagt) > amtlich abgeleitet > offene Zivilgesellschaft > Journalismus. Sekundärquellen nur, wo es keine Primärquelle gibt, und dann benannt.
2. Jede Angabe mit Quelle und Stand-Datum; Quellenregister öffentlich in der App.
3. Symmetrie: Für alle Parteien dieselbe Quellenart und derselbe Stand.
4. Lücken zeigen statt füllen („In der Quelle nicht behandelt“, „Für diesen Bezirk keine Daten“).
5. Keine eigenen Schlüsse als Fakten (z. B. „verschwindet = fertig“).
6. Sichtbarer Korrekturweg.

## A. Bereits genutzt

| # | Quelle | Wofür | Nutzbarkeit | Richtigkeit | Hauptrisiko |
|---|---|---|---|---|---|
| 1 | Hauskoordinaten (api.hamburg.de, gages_vereinfacht) | Adresse → Bezirk, Stadtteil, Wahlkreise, Polizei, Grundschule, Finanzamt | Hoch | Hoch | `postOrtsteil` als Stadtteil genutzt: Postort ≠ amtlicher Stadtteil möglich; Feld `grundschule` (zuständig oder nächstgelegen?) prüfen |
| 2 | Straßenverzeichnis (gages_vereinfacht/strassen) | Adress-Vorschläge | Hoch | Hoch | – |
| 3 | Bezirksgrenzen (verwaltungsgrenzen) | „Mein Bezirk“ | Hoch | Hoch | Namensfeld undokumentiert, per Heuristik gesucht |
| 4 | Bauweiser Baustellen (api.hamburg.de/baustellen) | „In Umsetzung“, „Schon da“ | Hoch | Mittel | Verschwindet = „fertig“ gilt auch für abgesagte/verschobene; vor allem Straßenraum, kein Hochbau |
| 5 | B-Pläne im Verfahren (bplaene/prosin_imverfahren) | „Geplant“, „Pläne in Arbeit“ | Hoch | Mittel | Keine Verfahrensphase/Auslegungsfrist; „verschwindet = abgeschlossen“ gilt auch für eingestellte Verfahren |
| 6 | DIPAS cockpitdatamap (beteiligung.hamburg) | Online-Umfragen | Mittel | Hoch | Interner, undokumentierter Endpunkt (nicht die PDS-Schnittstelle); Lizenz CC BY-NC-ND → nur wörtlich; nur Punktkoordinate; wenige aktive Verfahren |
| 7 | bv-hh.de RSS (Drittprojekt, scrapt ALLRIS) | Anträge & Beschlüsse | Mittel | Mittel | Kein amtlicher Kanal, Ehrenamtsprojekt; Straßen-Zuordnung per Textsuche (Fehltreffer/Lücken); Vollständigkeit unbekannt |
| 8 | Wikipedia Mitgliederliste Bürgerschaft | Deine Abgeordneten, Sitze | Mittel | Mittel–hoch | Nicht amtlich, editierbar, Nachrücker verzögert; HTML-Parsing bricht bei Layoutänderung; Schema-Kommentar nennt noch abgeordnetenwatch |
| 9 | ZDFheute (Feb 2025) + MieterJournal (Dez 2024), redaktionell übertragen | Parteipositionen | Hoch (statisch) | Mittel | Sekundärquelle, ~2 Jahre alt; viele „steht nichts dazu“ = Quellenlücke, wirkt wie fehlende Position (Fairness-Risiko); Primärquelle wären Wahlprogramme |
| 10 | Senats-Pressemitteilung Haushaltsentwurf 2027/28 + Steuertarif im Code | Steuergeld | Hoch (statisch) | Mittel | Entwurf, nicht beschlossen (Abstimmung Mitte Dez.); Tarif 2025 hart codiert, 2026er gilt schon; „Rest“ errechnet |
| 11 | Transparenzportal Zuwendungen (CKAN/XLSX, CC0) | Zuschüsse | Hoch | Mittel | Amtlich, aber Ortsbezug nur über Namen im Text; Privatperson-Erkennung per Regex |
| 12 | Beteiligungswege (redaktionell, hamburg.de geprüft Nov 2026) | „Auch ohne Umfrage mitreden“ | Hoch | Hoch (Stand) | Links veralten; nur ein Quartiersbeirat (Hamm) hinterlegt |
| 13 | Live-Abruf offizieller Seiten + KI-Zusammenfassungen (Baustellen, Drucksachen, Typen, Quellseiten) | „Kurz gesagt“ | Mittel | Mittel | Keine Quelle, sondern Umformung; als Entwurf markiert, Prüfprozess (reviewed) noch nicht gelebt |

## B. Vorgeschlagen für „Pläne“ (aus [plan-quellen.md](plan-quellen.md))

| Quelle | Nutzbarkeit | Richtigkeit | Bemerkung |
|---|---|---|---|
| FNP-Änderungen im Verfahren (`fnp_aend`) | Hoch | Hoch | Eigene Collection „im Verfahren“; abstrakt (gesamtstädtisch), oft Parallelverfahren zu B-Plan |
| Landschaftsprogramm-Änderungen (`lapro_aend`) | Hoch | Hoch | Laufende Verfahren enthalten, aber nicht sauber getrennt → Filter nötig; für Laien schwer verständlich |
| Radrouten+ (`radrouten_plus`) | Hoch | Mittel | Amtlich, aber Vorzugstrassen, keine beschlossenen Strecken; 196 Segmente, Metropolregion; kein Verfahren |
| RISE-Projekte (`rise_projekte`) | Hoch | Niedrig (Aktualität) | 29 Einträge, 2 Gebiete, teils 2013–2019 → nicht lohnend |
| Planfeststellung (UVP-Verbund, OpenSearch) | Unklar | Hoch | Amtliche Verfahren mit Fristen; Schnittstelle existiert, Felder/Nutzungsbedingungen ungeprüft, robots.txt blockiert unseren Test |
| Vorhaben aus Drucksachen (KI-Extraktion) | Mittel | Niedrig–mittel | Abgeleitet aus Quelle 7, erbt deren Lücken; Ort/Phase per KI fehleranfällig; nur mit Prüfung |

## C. Weitere empfohlene Quellen

### Ersetzen schwache Quellen durch Primärquellen
| Quelle | Ersetzt/ergänzt | Nutzbarkeit | Richtigkeit | Bemerkung |
|---|---|---|---|---|
| ALLRIS der Bezirke direkt (sitzungsdienst-<bezirk>.hamburg.de) | bv-hh.de (7) | Mittel | Hoch | Offizielles Portal der 7 Bezirksversammlungen. Heute kein OParl, daher Scraping. Liefert auch Mitglieder der Bezirksversammlung und Sitzungstermine |
| Amtliches Wahlergebnis der Landeswahlleitung (Gewählte je Wahlkreis) + Bürgerschaft für Nachrücker | Wikipedia (8) | Mittel | Hoch | Statisch nach Wahl, Änderungen selten; Abgleich per Hand oder Scraping. Verfügbarkeit des Gewählten-Verzeichnisses noch prüfen |
| Wahlprogramme der Parteien (Primärtext) | ZDFheute/MieterJournal (9) | Hoch (statisch) | Hoch | Für alle Parteien gleiches Raster, eigene Paraphrase mit Seitenangabe |
| Beschlossener Haushaltsplan (nach Beschluss Mitte Dez.) | Pressemitteilung (10) | Hoch | Hoch | Drucksache der Bürgerschaft / Transparenzportal |
| DIPAS PDS-Schnittstelle (dokumentiert) | cockpitdatamap (6) | Hoch | Hoch | Offizielle Referenz-API laut EU-Doku; Lizenz mit Stadtwerkstatt klären |

### Schließen Lücken
| Quelle | Lücke | Nutzbarkeit | Richtigkeit | Bemerkung |
|---|---|---|---|---|
| Bekanntmachungen im Amtlichen Anzeiger + B-Plan-Seiten auf hamburg.de („Beteiligung der Öffentlichkeit vom … bis …“) | Auslegungsfristen B-Plan, FNP, Planfeststellung | Mittel (PDF/HTML) | Hoch (rechtsverbindlich) | Behebt Hauptschwäche von (5). Parallel bei BSW (diplanung@bsw.hamburg.de) nach DiPlanBeteiligung-Feed fragen; Berlin hat RSS und Schnittstelle |
| Parlamentsdatenbank der Bürgerschaft | Landesebene: Drucksachen, Schriftliche Kleine Anfragen, Beschlüsse | Niedrig–mittel (keine API, Scraping) | Hoch | Kleine Anfragen enthalten oft lokale Fakten mit Senatsantwort |
| Bezirksversammlung: Mitglieder je Wahlkreis (ALLRIS) | Lokalste gewählte Ebene fehlt komplett | Mittel | Hoch | Wahlkreis BV liegt bereits aus Hauskoordinaten vor |
| Transparenzportal: Senatsbeschlüsse, Verträge ≥ 100.000 € (HmbTG), Gutachten | „Was kostet das, wer baut?“ | Hoch (CKAN, schon genutzt) | Hoch | Gesetzliche Veröffentlichungspflicht |
| Wahlbezirke/Wahllokale (api.hamburg.de/wahlen) + Wahlergebnisse/Wahlbeteiligung je Stadtteil (Statistikamt Nord) | Wahl-Kontext, „Dein Wahllokal“ | Hoch | Hoch | Neutral, hilfreich vor Wahlen (Bezirks-/Bürgerschaftswahl) |
| Stadtteilprofile (Statistikamt Nord, `regionalstatistische_daten_stadtteile`) | Kontext zu Anträgen | Hoch | Hoch | Nur Fakten, keine Bewertung |

### Nur mit Vorbehalt / nicht empfohlen
| Quelle | Warum |
|---|---|
| Wahl-O-Mat-Datensatz Hamburg 2025 | Inhaltlich ideal (alle 16 Parteien, von Parteien autorisiert), aber bpb untersagt jede Nutzung außer wissenschaftlicher/journalistischer Analyse, ausdrücklich auch Abgleich-Angebote. Nur verlinken oder Erlaubnis bei bpb/LZ Hamburg einholen |
| abgeordnetenwatch | Gute Daten (CC0), API blockiert Server → Datenpartnerschaft anfragen statt umgehen |
| Baugenehmigungen (`baugenehmigungen`) | Nur Summen je Bezirk, keine einzelnen Vorhaben → höchstens Statistik |
| Poliscope u. ä. kommerzielle Aggregatoren | Kostenpflichtig, Herkunft je Datensatz schwer prüfbar; für Hamburg nicht nötig |
| Presse/Social Media als Datenquelle | Nur für Einordnung mit Link, nie als Faktenbasis |

## Prioritäre Korrekturen
1. Stadtteil-Feld prüfen (`postOrtsteil` vs. amtlicher Stadtteil): betrifft Drucksachen-Zuordnung und Zuschüsse.
2. „Verschwindet = fertig“ für B-Pläne und Baustellen sprachlich entschärfen („nicht mehr gelistet“).
3. Parteipositionen: Lücken als „In der Quelle nicht behandelt“ klar kennzeichnen (geschieht teils), mittelfristig auf Wahlprogramme umstellen.
4. Steuertarif 2026 einpflegen; Haushalt nach Beschluss im Dezember aktualisieren.
5. DIPAS: auf dokumentierte PDS-Schnittstelle wechseln, Nutzung mit Stadtwerkstatt klären.
6. bv-hh.de: Betreiber kontaktieren (Abhängigkeit), mittelfristig ALLRIS direkt bzw. OParl-Freischaltung. Stand Dez. 2026: kein OParl.
7. Quellenregister-Seite in der App (alle Quellen, Lizenz, Stand, bekannte Lücken).
