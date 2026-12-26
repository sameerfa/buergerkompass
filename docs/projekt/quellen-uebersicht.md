# Quellen-Übersicht Bürgerkompass (Stand 16.12.2026)

Alle Quellen, die die App heute nutzt oder für die nächsten Schritte geplant sind, jeweils mit der Frage: **Ist das die beste Quelle, oder gibt es eine verifiziertere?** Abschnitt E bewertet, ob es die Quellen auch außerhalb Hamburgs gibt, Abschnitt F, wie sich die Pflege der Anschlüsse begrenzen lässt.
Fasst [quellen-bewertung.md](quellen-bewertung.md), [plan-quellen.md](plan-quellen.md) und [quellen-parldok-presse-udp.md](quellen-parldok-presse-udp.md) zusammen und bringt sie auf den Stand nach PR #16–#34.

**Rangfolge der Verlässlichkeit**
1. **Primär-amtlich:** Die Stelle, die entscheidet, veröffentlicht es selbst (Protokoll, Drucksache, Geodaten des LGV).
2. **Amtlich abgeleitet:** amtliche Daten, aber aufbereitet oder nur teilweise passend (z. B. Pressemitteilung statt Beschluss).
3. **Drittprojekt oder Zivilgesellschaft:** spiegelt amtliche Daten, ist aber nicht selbst amtlich (bv-hh.de, abgeordnetenwatch, Wikipedia).
4. **Sekundär oder Presse:** Einordnung durch Dritte.

**Urteil**
- ✅ **Beste Quelle:** Eine verlässlichere gibt es nicht.
- 🔄 **Übergang:** Es gibt eine bessere, die wir noch nicht nutzen (können).
- ⚠️ **Ersetzen:** Eine klar bessere ist verfügbar.

---

## A. Heute genutzt

| # | Quelle | Wofür in der App | Rang | Urteil | Bessere oder ergänzende Quelle |
|---|---|---|---|---|---|
| 1 | **Hauskoordinaten** (api.hamburg.de, LGV) | Adresse → Bezirk, Stadtteil, Wahlkreise | 1 | ✅ | Keine. Offen ist nur, ob das genutzte Feld `postOrtsteil` immer der amtliche Stadtteil ist. Abgleich mit den Stadtteilgrenzen (verwaltungsgrenzen) derselben API |
| 2 | **Straßenverzeichnis** (api.hamburg.de) | Adress-Vorschläge | 1 | ✅ | – |
| 3 | **Bezirks- und Verwaltungsgrenzen** (api.hamburg.de) | „Mein Bezirk“ | 1 | ✅ | – |
| 4 | **Bauweiser / Baustellen** (api.hamburg.de) | Baustellen vor deiner Tür | 1 | ✅ für Straßenbaustellen | Hochbau fehlt (dafür gibt es keine offene Einzelquelle). „Nicht mehr gelistet“ heißt nicht „fertig“. Nur ~150 koordinierte größere Baustellen, kurze Sperrungen fehlen: siehe 4a |
| 4a | **Verkehrsmeldungen der Polizei** (geodienste.hamburg.de/wfs_verkehrsinformation, Layer hauptmeldungen_aktuell, dl-de/by-2.0), seit PR #82 (21.12.2026) | Kurze Sperrungen und Engstellen durch Bauarbeiten (z. B. Dorotheenstraße Okt.–Dez. 2026) | 1 | ✅ für Verkehrsfolgen | Sagt nicht, wer baut und warum; Texte wörtlich aus der Meldung, keine KI. Doppelte zu Bauweiser (≤ 60 m) ausgeblendet. Baustellen ohne Verkehrsbehinderung (Gehweg, Hochbau) fehlen weiter |
| 5 | **Bebauungspläne im Verfahren** (api.hamburg.de, prosin) | Geplante Vorhaben | 1 | ✅ für Lage und Titel | Auslegungsfristen fehlen: **Amtlicher Anzeiger** und B-Plan-Seiten auf hamburg.de (rechtsverbindlich); bei der BSW nach einem DiPlanBeteiligung-Feed fragen |
| 6 | **DIPAS cockpitdatamap** (beteiligung.hamburg) | Online-Beteiligungen | 1, aber interner Endpunkt | ⚠️ | **DIPAS PDS-Schnittstelle** (offiziell dokumentiert). Lizenz CC BY-NC-ND mit der Stadtwerkstatt klären |
| 7 | **bv-hh.de** (RSS, seit PR #21 auch Volltext der Seiten) | Anträge, Empfehlungen, Antworten der Bezirksversammlungen | 3 | 🔄 | **ALLRIS der 7 Bezirke** (sitzungsdienst-…hamburg.de) ist die amtliche Quelle, hat aber kein OParl. Bis es OParl gibt, bleibt bv-hh das Praktikabelste; Betreiber kontaktieren; wöchentlicher Abgleich mit ALLRIS geplant |
| 8 | **Abgeordnete: Handbuch der Bürgerschaft** (seit PR #29–#34), Wikipedia nur noch als Rückfall | Deine Abgeordneten (Wahlkreis und Landesliste) | 1 | ✅ | **Handbuch „Abgeordnete und Gremien“** (Band 1, Stand Februar 2026, PDF) mit Wahlkreisabgeordneten, Listenmandaten und Mandatsveränderungen. Die App wechselt nur bei vollständigem Lesen (121 Sitze, Nachrücker, keine ungelesenen Zeilen); Prüfseite `/api/eval/abgeordnete`. Später: wöchentlicher Abgleich mit der Abgeordnetenliste auf der Website der Bürgerschaft für Änderungen nach Februar 2026 |
| 9 | **ZDFheute (Feb. 2025) + MieterJournal (Dez. 2024)** | Parteipositionen | 4 | ⚠️ | **Wahlprogramme der Parteien** (Primärtext, gleiches Raster für alle, Seitenangabe). Der Wahl-O-Mat-Datensatz wäre ideal, die bpb untersagt aber die Nutzung |
| 10 | **Senats-Pressemitteilung Haushaltsentwurf 2027/28** + Steuertarif im Code | Steuergeld | 2 | 🔄 | **Beschlossener Haushaltsplan** (Drucksache der Bürgerschaft / Transparenzportal), sobald beschlossen. Steuertarif auf 2026 aktualisieren |
| 11 | **Transparenzportal: Zuwendungen** (CKAN, CC0) | Zuschüsse | 1 | ✅ | Ortsbezug nur über den Namen im Text, das ist eine Grenze der Quelle selbst |
| 12 | **Beteiligungswege** (redaktionell, aus hamburg.de geprüft Nov. 2026) | „Auch ohne Umfrage mitreden“ | 1 (Stand) | ✅ | Kein Ersatz nötig; Links regelmäßig prüfen |
| 13 | **Vorläufige Beschlussprotokolle der Bürgerschaft** (seit PR #16) | Bürgerschaftsbeschlüsse, Abstimmung je Fraktion | 1 | ✅ | Einzige Quelle für das Abstimmungsverhalten. Später gegen das **endgültige Plenarprotokoll** abgleichen. Stimmenzahlen gibt es nicht (Handzeichen) |
| 14 | **ParlDok: Drucksachen** (seit PR #17) | Inhalt der Beschlüsse (Petitum, Begründung) | 1 | ✅ | Keine bessere. Abruf vom Server funktioniert (16.12.2026: 120 geladen, 17 Fehler beim ersten Nachholen, werden nach 2 Stunden erneut versucht); Fehlergrund wird gespeichert; Testset `/api/eval/buergerschaft`. Bürgerschaftskanzlei nach Export oder Feed fragen |
| 15 | **KI-Texte** (OpenAI gpt-6-luna, seit 16.12.) | Titel, Worum geht's, Für dich, Wie geht es weiter | – (keine Quelle) | – | Nur Umformung der Quellen 7 und 14, als „automatisch zusammengefasst“ markiert, mit Testset (20 Bezirks- und 6 Bürgerschafts-Fälle) und automatischen Prüfungen. Hat das Papier eine eigene Kurzfassung in einfacher Sprache, wird künftig diese wörtlich gezeigt |

## B. Geplant

| Quelle | Wofür | Rang | Urteil | Bemerkung |
|---|---|---|---|---|
| **FNP-Änderungen im Verfahren** (`fnp_aend`) | Weitere Pläne neben B-Plänen | 1 | ✅ | Gleiche API wie B-Pläne, geringer Aufwand |
| **Landschaftsprogramm-Änderungen** (`lapro_aend`) | Grün- und Freiflächen-Planung | 1 | ✅ | Laufende Verfahren herausfiltern; für Laien schwer verständlich |
| **Planfeststellung** (UVP-Verbund, OpenSearch) | Große Vorhaben (U5, A26, S4) mit Einwendungsfristen | 1 | ✅ | Wichtigste Quelle für „Mitreden“; Schnittstelle und Nutzungsbedingungen noch klären |
| **Amtlicher Anzeiger** | Auslegungsfristen für B-Plan, FNP, Planfeststellung | 1 (rechtsverbindlich) | ✅ | PDF/HTML, Auslesen aufwendiger |
| **Radrouten+** (`radrouten_plus`) | Frühe Radplanung | 1 | ✅ mit Vorbehalt | Vorzugstrassen, keine beschlossenen Strecken: als „frühe Planung“ kennzeichnen |
| **Mitglieder der Bezirksversammlungen** (ALLRIS) | Lokalste gewählte Ebene | 1 | ✅ | Wahlkreis liegt aus Quelle 1 schon vor |
| **Transparenzportal: Senatsbeschlüsse, Verträge ab 100.000 €, Gutachten** | „Was kostet das, wer baut?“ | 1 | ✅ | Gesetzliche Veröffentlichungspflicht (HmbTG) |
| **Wahlbezirke, Wahllokale** (api.hamburg.de) + **Wahlergebnisse je Stadtteil** (Statistikamt Nord) | Wahl-Kontext | 1 | ✅ | Neutral, vor Wahlen hilfreich |
| **Stadtteilprofile** (Statistikamt Nord) | Kontext zu Anträgen | 1 | ✅ | Nur Fakten |
| **Pressemeldungen des Senats und der Bezirksämter** (hamburg.de) | Frühes Signal für Senatsbeschlüsse, lokale Meldungen | 2 | ✅ eingeschränkt | Primärquelle nur für die Tatsache eines Beschlusses, nicht für Bewertungen darin. Immer „Der Senat meldet“ mit Link |
| **Ältere Beschlussprotokolle der 23. Wahlperiode** (Sitzungen 1–28) | Vollständige Abstimmungshistorie | 1 | ✅ | Einmalig nachladen |
| **SensorThings / Echtzeit** (iot.hamburg.de) | Verkehr, Ladesäulen | 1 | optional | Kein Demokratie-Bezug |

## C. Bewusst nicht genutzt

| Quelle | Warum nicht |
|---|---|
| Wahl-O-Mat-Datensatz | Nutzung außer für Wissenschaft und Journalismus untersagt (bpb). Nur verlinken oder Erlaubnis einholen |
| abgeordnetenwatch-API | Daten gut (CC0), API blockiert Server: Datenpartnerschaft anfragen statt umgehen |
| Journalistische Presse und Social Media | Nur Einordnung mit Link, nie Faktenbasis |
| Kommerzielle Aggregatoren (z. B. Poliscope) | Kostenpflichtig, Herkunft schwer prüfbar |
| RISE-Projekte (`rise_projekte`) | Veraltet (teils 2013–2019), nur 2 Gebiete |
| Baugenehmigungen (`baugenehmigungen`) | Nur Summen je Bezirk, keine Einzelvorhaben |

## D. Die wichtigsten Verbesserungen (Stand der Entscheidung 16.12.2026)
1. **Abgeordnete:** Wikipedia durch das Handbuch der Bürgerschaft ersetzen, Listenabgeordnete mit anzeigen. **Umgesetzt** (PR #29–#34), Wechsel im nächtlichen Lauf nach vollständigem Lesen.
2. **Parteipositionen:** von ZDFheute/MieterJournal auf die Wahlprogramme umstellen. Lücken als „im Programm nicht behandelt“ zeigen. **Beschlossen.**
3. **Fristen zum Mitreden:** Amtlicher Anzeiger und Planfeststellung (UVP-Verbund) anbinden. **Beschlossen.**
4. **Bezirksversammlungen:** E-Mail an den bv-hh-Betreiber, wöchentlicher Abgleich bv-hh gegen ALLRIS (ca. ½ Tag). ALLRIS selbst auslesen (ca. 3–5 Tage, 1–3 h Pflege/Monat) nur, falls bv-hh vor OParl ausfällt.
5. **Haushalt:** auf den beschlossenen Haushaltsplan umstellen, sobald die Bürgerschaft ihn beschlossen hat; Steuertarif 2026. **Beschlossen.**

---

## E. Übertragbarkeit: Gibt es die Quellen auch außerhalb Hamburgs? (Stand 16.12.2026)

Ergänzt [datenverfuegbarkeit-tam.md](datenverfuegbarkeit-tam.md), die Parlamente und Räte schon ausführlich bewertet.

**Zugänglichkeit**
- **A:** offizielle Schnittstelle oder Download
- **B:** maschinenlesbar, aber je Stelle anders
- **C:** nur Webseiten oder PDFs auslesen
- **–:** gibt es nicht flächendeckend

**Ebene, auf der die Arbeit anfällt**
- **1×:** ein Anschluss für ganz Deutschland
- **16×:** einer je Bundesland
- **Kommune:** einer je Stadt, Kreis oder Gemeinde, also hunderte bis tausende

| Quelle in Hamburg | Bundesweites Gegenstück | Zugang | Ebene | Einschätzung |
|---|---|---|---|---|
| Hauskoordinaten, Straßen, Grenzen (LGV) | **Amtliche Hauskoordinaten Deutschland (HK-DE)**, von der Zentralen Stelle der Vermessungsverwaltungen aus den Landesdaten gebündelt; viele Länder geben sie als Open Data (EU-Vorgabe „High-Value Datasets“) | A | 1× (bzw. 16×, wo nur Landesdienste offen sind) | ✅ gut übertragbar. Lizenz je Land prüfen |
| Bauweiser (Baustellen) | Kein bundesweites Gegenstück; einzelne Städte und Länder veröffentlichen Baustellen offen, Autobahnen bundesweit | B–C | Kommune | ⚠️ lückenhaft, in vielen Städten gar nicht offen |
| B-Pläne im Verfahren | **Zentrale Landesportale für Bauleitplanung** (Pflicht nach BauGB, §§ 6a, 10a, 3 Abs. 2); Standard XPlanung; Hamburgs DiPlanung wird u. a. in Bayern eingeführt (dort Pflicht ab 31.10.2026) | B | 16× | ✅ zunehmend gut: Die Pflicht zu Landesportalen bündelt die Kommunen; Format je Land noch verschieden |
| Planfeststellung (geplant) | **UVP-Verbundportal der Länder** + **UVP-Portal des Bundes** (UBA), gesetzlich vorgeschrieben (UVPG § 20, UVP-Portale-Verordnung) | A–B | 1× + 1× | ✅ sehr gut übertragbar: ein Anschluss deckt alle Länder |
| Amtlicher Anzeiger (geplant) | Amtsblätter der Länder und Kommunen | C | 16× + Kommune | ⚠️ aufwendig: PDF, je Stelle anders |
| DIPAS (Online-Beteiligung) | DIPAS wird auch in München, Leipzig und Bremen sowie in einer Anwendergemeinschaft genutzt; andere Städte nutzen andere Werkzeuge | B | Kommune | ⚠️ zersplittert: je Stadt ein anderes System |
| bv-hh.de (Bezirksversammlungen) | **Ratsinformationssysteme**: OParl bei ca. 15–21 % der Bevölkerung, mit Auslesen ca. 51–57 % (Kommunen ab 20.000 Einwohnern); siehe datenverfuegbarkeit-tam.md | A (OParl) / C | Kommune | 🔄 machbar, aber der größte Aufwand: viele Systeme. Hebel: OParl bei Rechenzentren freischalten lassen |
| Beschlussprotokolle + ParlDok (Bürgerschaft) | **Landtage**: keiner mit offizieller Schnittstelle außer Berlin (PARDOK, XML-Export, Beta-API); alle Dokumente öffentlich auslesbar; etwa 6–8 Programme für 16 Länder, da viele dieselbe Software nutzen (STARWEB, ParlDok) | C (Berlin A) | 16× | 🔄 machbar mit Aufwand. Abstimmungen stehen meist nur als Text in den Protokollen, wie in Hamburg |
| Bundestag | **DIP-API** (Bundestag und Bundesrat), dokumentiert, kostenlos | A | 1× | ✅ Goldstandard |
| Abgeordnete (Handbuch) | **abgeordnetenwatch-API** (Bundestag, alle 16 Landtage, EU-Parlament; CC0), Landtags-Handbücher, Landeswahlleitungen | A (Partnerschaft nötig) / C | 1× | ✅ gut übertragbar, wenn abgeordnetenwatch uns freischaltet; sonst 16 Handbücher |
| Wahlprogramme (geplant) | Gibt es überall (Bund, Länder, oft auch Kommunen) | C (PDF) | 1× je Wahl und Partei | ✅ übertragbar; Aufwand ist die redaktionelle Zusammenfassung je Wahl |
| Wahlergebnisse, Wahlbezirke | Bundeswahlleiterin und Statistische Landesämter | A–B | 1× + 16× | ✅ gut |
| Haushalt (Senat, geplant: beschlossener Plan) | Haushaltspläne von Bund, Ländern und Kommunen | C (meist PDF), selten B | 1× + 16× + Kommune | ⚠️ überall vorhanden, selten maschinenlesbar |
| Transparenzportal (Zuwendungen) | Hamburgs Transparenzgesetz ist eine Ausnahme; andere Länder veröffentlichen Zuwendungen nur teilweise (z. B. Bremen als Quartalsberichte) | B–C | 16× | ⚠️ schlecht übertragbar |
| Stadtteilprofile, Statistik | Statistische Landesämter; Kleinräumiges (Stadtteile) nur in größeren Städten | A–B | 16× + Großstädte | ✅ für Großstädte |
| Pressemeldungen | Überall, meist als HTML | C | 16× + Kommune | ✅ eingeschränkt (Signal, keine Faktenbasis) |
| KI-Texte, Redaktionsleitfaden, Testsets | Unabhängig vom Ort | – | – | ✅ voll übertragbar; Testsets je neuer Quelle ergänzen |

### Was das für eine Ausweitung heißt
1. **Hamburg ist der einfachste Fall.** Als Stadtstaat ist Hamburg Land und Kommune in einem: ein Parlament, eine Geodaten-API, ein Transparenzportal. In Flächenländern kommen drei Ebenen zusammen (Land, Kreis, Gemeinde), und die App muss sie getrennt zeigen und zuordnen (wer entscheidet was?).
2. **Bundesweit einheitlich und schnell machbar** sind die Bausteine **„Wer vertritt mich?“** (Adressen + Wahlkreise + abgeordnetenwatch) und **„Kann ich mitreden?“ bei großen Vorhaben** (UVP-Verbund) sowie der Bundestag (DIP).
3. **Je Land einmal zu bauen:** Landtag (6–8 Programme) und Bauleitplanung (Landesportale).
4. **Der teure Teil ist „Was passiert vor meiner Tür?“:** Ratsinformationen, Baustellen und Beteiligung liegen bei jeder Kommune einzeln. Mit OParl erreicht man nur etwa ein Fünftel der Bevölkerung, mit Auslesen gut die Hälfte. Als Abkürzung gibt es kommerzielle Anbieter (z. B. Poliscope, laut Eigenangabe rund 90 % der Gemeinden), mit Kosten und Abhängigkeit.
5. **Empfohlener zweiter Standort: Berlin.** Auch ein Stadtstaat (gleiche Architektur), mit dem einzigen Landesparlament mit offizieller Schnittstelle (PARDOK) und OParl in 11 von 12 Bezirken. Danach Großstädte mit OParl (z. B. Köln, Düsseldorf, Bonn, Leipzig, Dresden, Münster) samt ihrem Landtag.
6. **Technisch** ist der Pilot ausweitbar, weil Quellen schon als getrennte Bausteine (Domänen) gebaut sind. Nötig sind: eine Ebene „Gebiet“ (Land, Kreis, Gemeinde, Bezirk) statt der Hamburg-Begriffe Bezirk und Stadtteil, und je Quellenart ein allgemeiner Anschluss (OParl, Landesportal) statt Hamburg-Sonderwegen.

**Aufwand (Schätzung, Stand 16.12.2026)**

| Baustein | Einmalig bauen | Laufende Pflege | Reichweite |
|---|---|---|---|
| Bundesweit einmal: Adressen, Wahlkreise, Abgeordnete, große Vorhaben (UVP), Bundestag | 2–3 Wochen | wenige Stunden/Monat | ganz Deutschland |
| Je Land: Landtage (6–8 Programme) samt Abstimmungen | 2–3 Monate | 15–30 h/Monat | 16 Länder |
| Je Land: Bebauungspläne über Landesportale | 1–2 Monate | gering | 16 Länder |
| Je Kommune: Räte über OParl | 2 Wochen | gering | ca. 1/5 der Bevölkerung |
| Je Kommune: Räte über Auslesen (ca. 15 Produkte) | 2–3 Monate | ½–1 Stelle, mit Abschnitt F ¼–½ Stelle | gut die Hälfte der Bevölkerung |
| Je Kommune: Baustellen, Beteiligung, Zuschüsse | je Stadt neu | je Stadt | nur wo offen |
| KI-Texte bundesweit | – | ca. 600 €/Jahr bei ca. 50.000 Papieren/Monat | überall |
| Server und Datenbank | – | ca. 50–300 €/Monat | – |

Zur Einordnung: Hamburg hat etwa 3–4 Wochen gekostet; ein zweiter Stadtstaat (Berlin) etwa 2–3 Wochen. Ganz Deutschland mit allen Ebenen heißt ein kleines Team über ein bis zwei Jahre. Der teuerste Posten ist die laufende Pflege der Kommunal-Anschlüsse.

Quellen: Hauskoordinaten Deutschland (sg.geodatenzentrum.de), Präsentationen DiPlanung Bayern (digitale.planung.bayern.de), UVP-Portale-Verordnung (gesetze-im-internet.de/uvpportv), Umweltbundesamt zu UVP-Portalen, Pressemeldung BSW 29.06.2023 zu DIPAS-Nutzern, abgeordnetenwatch-API-Dokumentation, Mitteilung des Senats Bremen Drs. 21/1665, [datenverfuegbarkeit-tam.md](datenverfuegbarkeit-tam.md).

---

## F. Pflege-Strategie: Anschlüsse, die mitlernen (Stand 16.12.2026)

**Warum Pflege nicht ganz verschwindet:** Quellen ändern sich von außen. Layout-Updates eines Ratsinformationssystems, Systemwechsel einer Kommune, Server, die Abrufe abweisen. Dazu kommen PDF-Eigenheiten, die erst verstanden werden müssen. Beispiel Handbuch der Bürgerschaft, 16.12.2026: Umbruch am Bindestrich („Barth-“/„Dworzyński“), Umbruch nach dem Komma („von Treuenfels-Frowein,“/„Anna-Elisabeth 2“), Akzent als eigenes Zeichen („Dworzy´nski“), abgeschnittener Vermerk („Mandat nicht“ statt „Mandat nicht angenommen“), Text nach dem Tabellenende (Geburtsdaten, Bildnachweise).

**Was sich wiederholt:** Die meisten dieser Fälle sind typische PDF- und Tabellenprobleme und kommen in jeder Quelle wieder. Einmal gelöst, bleiben sie gelöst, wenn die Lösung an einer gemeinsamen Stelle liegt. Nicht wiederkehrend sind Layout-Änderungen und Systemwechsel: Die Kurve flacht ab, wird aber nicht null.

**Aufbau in fünf Stufen**
1. **Selbst erkennen** (heute schon): Plausibilitätsprüfungen je Quelle, z. B. „höchstens 121 Sitze“, „jedes niedergelegte Mandat hat einen Nachrücker“, „keine ungelesenen Zeilen“, „mindestens n neue Papiere je Woche“. Schlägt eine Prüfung fehl, wird nichts Falsches gezeigt; der Grund steht in `ops.source_runs` und auf einer Prüfseite.
2. **Letzten guten Stand zeigen:** Fällt eine Quelle aus, zeigt die App den letzten geprüften Stand mit Datum (wie beim Handbuch: Wikipedia bleibt, bis das Handbuch vollständig gelesen ist).
3. **KI als Rückfall-Leser:** Scheitert der feste Leser, zieht eine KI die Felder aus dem Rohtext (Titel, Datum, Gremium, Ergebnis). Dieselben Prüfungen laufen darüber. Teurer und etwas ungenauer, überbrückt aber, bis der feste Leser repariert ist.
4. **KI schlägt die Reparatur vor:** Mit Rohtext, Fehlermeldung und Tests erzeugt eine KI einen Fix samt neuem Testfall. Ein Mensch prüft und gibt frei (Minuten statt Stunden).
5. **Gedächtnis:** Jeder reparierte Fall wird Testfall und Regel in einer **gemeinsamen Bibliothek** (Bindestrich- und Komma-Umbrüche, Akzente, abgeschnittene Vermerke, Seitenzahlen in Tabellen, Datumsformate, Petitum-Formulierungen). Alle Leser (Bürgerschaft, Handbuch, Bezirke, später Landtage und Kommunen) nutzen sie. Dasselbe Problem in einer neuen Quelle wird dann automatisch richtig gelesen.

**Grenze:** Kein unbeaufsichtigtes Selbst-Umbauen. Eine Prüfung erkennt „124 statt 121“, aber nicht, ob es die richtigen 121 sind. Bei einer Demokratie-App kostet ein falscher Name oder ein falsches Abstimmungsergebnis Vertrauen; jede Änderung an einem Leser wird von einem Menschen freigegeben.

**Wirkung auf den Aufwand:** Mit Stufe 1–5 schätzungsweise ein Drittel bis die Hälfte der Pflege für Kommunal-Anschlüsse (statt ½–1 Stelle eher ¼–½ Stelle). Eine Person, die täglich KI-Vorschläge prüft und freigibt, bleibt nötig.

**Nächster Schritt (ca. ½ Tag):** Die Regeln aus Handbuch und ParlDok in eine gemeinsame Bibliothek ziehen, mit allen Testfällen an einer Stelle. Stufe 3 und 4 lohnen sich, sobald weitere Quellen (Landtage, Kommunen) dazukommen.
