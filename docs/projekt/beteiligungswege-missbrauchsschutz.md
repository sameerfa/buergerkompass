# Beteiligungswege & Missbrauchsschutz — Bürgerkompass (Pilot Hamburg)

Stand: 25.10.2026 · Bezug: Thesen 5, 6, 7, 8 in [thesen-hypothesen.md](thesen-hypothesen.md); Abschnitte 2b/2c im Konzept; PRD Abschnitt 4.5 und 8.

**Leitlinie:** Die App hilft, reale Beteiligungswege zu *finden und zu verstehen*. Sie reicht selbst nichts ein, sammelt keine Unterschriften und nimmt keine Stimmen mit Rechtswirkung entgegen.

## 1. Reale Beteiligungswege in Hamburg

| # | Weg | Wirkung | Zugänglichkeit | App-Anbindung |
|---|---|---|---|---|
| 1 | **Volksgesetzgebung** (Volksinitiative → Volksbegehren → Volksentscheid) | Sehr hoch: erfolgreicher Volksentscheid bindet Bürgerschaft und Senat (Bürgerschaft kann Bindung unter Bedingungen aufheben; kann Anliegen nach jeder Stufe übernehmen) | Niedrig: 10.000 Unterschriften (Initiative), 1/20 der Wahlberechtigten ≈ 65.835 (Begehren); Volksentscheid außerhalb von Wahltagen: Mehrheit + mind. 1/5 der Wahlberechtigten ≈ 263.338 Ja-Stimmen; papierbasierte Sammlung | Laufende Verfahren, Stufe, Fristen, Abstimmungstermine anzeigen. **Keine** Unterschriftensammlung |
| 2 | **Bürgerschaftsreferendum** | Hoch (bindend, Sperrfrist ≥ 3 Jahre bei Ja) | Nur Abstimmen; Gegenvorlage durch Initiativen mit 5 % Unterstützung in 3 Wochen | Termin, Vorlagen beider Seiten gleichwertig darstellen |
| 3 | **Stellungnahme im Bebauungsplanverfahren** (öffentliche Plandiskussion = frühzeitige Beteiligung; öffentliche Auslegung, 1 Monat) | Mittel bis hoch: jede Stellungnahme wird geprüft und abgewogen; Einreichende erhalten nach Feststellung des Plans schriftliche Mitteilung über das Ergebnis | Mittel: keine Voraussetzungen, aber Frist und Fachsprache; online über DiPlanBeteiligung, schriftlich oder zu Protokoll | **Bester Kandidat:** Frist, Klartext-Erklärung des Plans, Kalendereintrag, Deep-Link zur offiziellen Plattform, Schreibhilfe (siehe 3.3) |
| 4 | **Bürgerbegehren / Bürgerentscheid (Bezirk)** | Begrenzt: außerhalb der Bezirkszuständigkeit unverbindlich; Senat kann evozieren (These 7) | Mittel: 2–3 % Unterschriften je Bezirk, 6 Monate, papierbasiert | Informieren inkl. ehrlicher Angabe zur Verbindlichkeit; keine Sammlung |
| 5 | **Eingabe an die Bürgerschaft** | Mittel: muss behandelt werden; Ergebnis nur an die einreichende Person | Hoch: online, ohne Konto, ohne Staatsangehörigkeit | Deep-Link + Kurzanleitung (immer verfügbare Gelegenheit) |
| 6 | **Bürgerfragestunde** (Bezirksversammlung, öffentliche Ausschüsse) | Gering bis mittel: schafft Öffentlichkeit und direkten Kontakt | Mittel: Anwesenheit nötig, meist abends | Sitzungstermine und Tagesordnung am Vorgang, „Termin merken" |
| 7 | **Öffentliche Sitzungen besuchen** | Gering direkt, hoch für Verständnis | Mittel | Termine, Ort, Barrierefreiheit |
| 8 | **Direktkontakt zu Abgeordneten** (Bezirk, Bürgerschaft) | Schwer messbar, aber real | Hoch | Zuständige Abgeordnete pro Vorgang (Wahlkreis/Ausschuss), Kontaktweg verlinken (ggf. abgeordnetenwatch) |
| 9 | **Tendenz-Abstimmung in der App** | **Formal null** | Sehr hoch | Muss genau so gekennzeichnet sein |

**Offene Prüfpunkte vor dem Build:**
- Regelung der Bürgerfragestunde in allen 7 Bezirken prüfen (bisher nur anhand eines Antrags aus Hamburg-Nord von 2015 belegt; Fristen und Dauer unklar).
- Sammelfristen und -formen der Volksgesetzgebung aus Volksabstimmungsgesetz/-verordnung ergänzen.
- Weitere lokale Formate prüfen und ggf. ergänzen: Kinder- und Jugendbeteiligung der Bezirke, Stadtteilbeiräte (z. B. in Fördergebieten), Senioren-/Integrationsbeiräte.

## 2. Grundsatz: Opposition ermöglichen, Manipulation nicht verstärken

Organisierter Widerspruch gegen ein Vorhaben ist legitime Demokratie, auch wenn er laut ist. Die App bewertet daher **nie, wofür oder wogegen** sich jemand einbringt (Neutralitätsgebot). Sie verhindert nur, dass sie selbst zum Verstärker für Manipulation wird:

- **Astroturfing:** Schon wenige gefälschte Kommentare verzerren die wahrgenommene öffentliche Meinung; Vorab-Aufklärung schützt nur kurzfristig (Zerback & Töpfl 2021, Political Psychology).
- **Brigading:** koordinierte Stimmabgabe über geteilte Links, um ein Meinungsbild zu kippen.
- **Massenstellungnahmen:** identische, ggf. KI-generierte Serienbriefe fluten Behörden, ohne die Abwägung zu verbessern (dort zählen Argumente, nicht die Anzahl) — und entwerten den Kanal für alle.
- **Instrumentalisierung der App:** Kampagnen, die die App als Mobilisierungsplattform gegen (oder für) ein bestimmtes Vorhaben nutzen wollen.

## 3. Designregeln

### 3.1 Keine Meinungssignale ohne Kontext
- Keine öffentlichen Kommentare im MVP.
- Tendenz-Ergebnisse immer mit Teilnehmerzahl, grober Stadtteilverteilung und Hinweis „nicht repräsentativ, keine Rechtswirkung".
- Ergebnisbalken erst ab einer Mindestzahl an Stimmen anzeigen (z. B. 30), darunter „noch zu wenige Stimmen".

### 3.2 Tendenz-Abstimmung absichern
- Eine Stimme pro Gerät bzw. Konto und Vorgang, Ratenbegrenzung.
- Erkennung von Stimmspitzen (viele Stimmen in kurzer Zeit, gleiche Herkunft/Verweis-Link).
- Auffällige Ergebnisse werden **markiert** („ungewöhnlich viele Stimmen in kurzer Zeit"), nicht still gelöscht — Transparenz statt Moderation im Verborgenen.

### 3.3 Schreibhilfe statt Serienbrief
- Keine Ein-Klick-Stellungnahme, keine vorformulierten Volltexte, keine KI-Generierung kompletter Stellungnahmen.
- Stattdessen strukturierte Hilfe: Was ist eine wirksame Stellungnahme (eigene Betroffenheit, konkreter Planbezug, sachliche Begründung)? Leitfragen, Beispiele für Pro und Contra.
- Den Text schreibt die Person selbst; Einreichung ausschließlich über den offiziellen Kanal.

### 3.4 Neutrale Gelegenheiten
- Alle offenen Verfahren werden nach denselben Regeln gelistet (Relevanz für Wohnort/Themen, Frist), nicht nach Kampagnenstärke.
- Keine Kampagnen-Funktionen, keine bezahlte Hervorhebung, keine Push-Nachrichten mit Wertung („Stoppt Projekt X").
- Initiativen dürfen verlinkt werden, aber nur symmetrisch: Gibt es Initiativen auf beiden Seiten, werden beide gleichwertig gezeigt; Quelle und Träger sichtbar.

### 3.5 Harte Grenze
- Keine Unterschriftensammlung, keine Stimmabgabe mit Rechtswirkung, keine Einreichung im Namen von Nutzer:innen. Damit gibt es in der App nichts Rechtswirksames zu fälschen.

### 3.6 Transparenz der Regeln
- Öffentliche Seite „So funktioniert die Tendenz-Abstimmung / So listen wir Gelegenheiten" mit den obigen Regeln.
- Redaktionelle Richtlinien und ggf. Beirat (siehe Konzept, Abschnitt 7).

## 4. Messgrößen

- Anteil der Nutzer:innen, die von der App zu einem offiziellen Kanal weitergeleitet werden (Klick auf Deep-Link), je Weg.
- Anteil markierter (auffälliger) Tendenz-Abstimmungen.
- Verteilung der Weiterleitungen nach Stadtteil (Bezug zu These 6).

## Quellen

- Volksabstimmungen – hamburg.de — https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-inneres-und-sport/volksabstimmungen-102484
- Bürgerbeteiligung im Bebauungsplanverfahren – Bezirk Wandsbek — https://www.hamburg.de/politik-und-verwaltung/bezirke/wandsbek/themen/planen-bauen-wohnen/stadt-und-landschaftsplanung/buergerbeteiligung-76272
- Bauleitplanung Online / DiPlanBeteiligung — https://hh.beteiligung.diplanung.de/
- Mehr Demokratie Hamburg: Bürgerbegehren — https://hh.mehr-demokratie.de/themen/direkte-demokratie/buergerbegehren
- Online-Eingabe an die Hamburgische Bürgerschaft — https://www.buergerschaft-hh.de/EingabendienstOnline/
- Antrag Bürgerfragestunde, Bezirksversammlung Hamburg-Nord (2015) — https://gruene-nord.de/userspace/HH/galnord/Bilder/Fraktion/antraege/150611_BV_Alternativ-AN_GRUENE_SPD_BuergerfragestundeModernisieren.pdf
- Zerback, T. & Töpfl, F. (2021): Forged Examples as Disinformation. Political Psychology, doi:10.1111/pops.12767 — https://www.sobi.uni-passau.de/politische-kommunikation/aktuelles/meldung/neuer-artikel-veroeffentlicht-the-biasing-effects-of-political-astroturfing-comments-on-public-opinion-perceptions
