# Datenlage: Steuergeld & Instandhaltung (Pilot Hamburg)

Stand: 21.11.2026 · Anlass: Nutzerfeedback „Steuergeld zeigen“ und „Karte: wo wird wie viel Geld für Instandhaltung ausgegeben“.

## Ergebnis
Eine Karte „Instandhaltungs-Euro pro Ort“ ist mit offenen Daten **nicht** direkt baubar: Orte und Geld liegen in getrennten Quellen ohne gemeinsamen Schlüssel. Baubar sind (a) „Was wird vor deiner Tür gebaut/repariert“ (ohne Kosten) und (b) „Wofür gibt die Stadt/dein Bezirk Fördergeld aus“ (mit Beträgen, aber nur teilweise verortbar).

| Quelle | Geld? | Ort? | Format / Aktualität | Eignung |
|---|---|---|---|---|
| Zuwendungsvorgänge (Transparenzportal, Finanzbehörde; Fachverfahren INEZ) | Ja, je Bescheid (Empfänger, Zweck, Behörde/Dienststelle, Betriebs-/Investitionsanteil, Summe) | Keine Adressspalte; Ort teils im Freitext „Zweck“ bzw. über Empfänger geokodierbar | XLSX, Jahresdatensatz 2015–2025 (Stand 17.02.2026); früher quartalsweise | **Bester Kandidat** für „Steuergeld“: nach Bezirksamt filtern, Top-Beispiele je Stadtteil |
| Bezirkliche Sondermittel / Quartiersfonds | Ja, je Projekt | Meist Verein/Stadtteil im Text | Drucksachen in ALLRIS / Transparenzportal (HTML/PDF), Vergabe z. B. 3×/Jahr (Mitte) | Gut für Geschichten („2.500 € für …“), Bezirk entscheidet selbst; Extraktion halbautomatisch |
| Baustellenkarte (Geoportal/Verkehrliche Baustellenkoordinierung) | Nein (Kosten nicht gefunden) | Ja | Kartenlayer, laufend aktuell; ca. 2.000 Instandhaltungs-Baustellen/Jahr | Gut für „Was passiert vor meiner Tür“ (Zweck, Dauer) |
| Bezirks-Baustellenseiten (z. B. Wandsbek) | Nein | Ja | HTML, Zweck + Bauzeit | Ergänzung |
| Haushaltsplan / Haushaltsrechnung | Ja, nach Einzelplan/Produktgruppe | Nein (nur Bezirksämter als Einzelpläne 1.2–1.8) | PDF; interaktive Darstellung haushalt.digital, Download nicht bestätigt | Nur für Überblick „Wofür gibt Hamburg Geld aus“ |
| Verträge ≥ 100.000 € (Daseinsvorsorge / öffentliches Interesse, HmbTG) | Ja | Teils im Vertragstext | PDF-Dokumente im Transparenzportal | Für Großprojekte, aufwendig |
| Melde-Michel | Nein | Ja (Karte gemeldeter Schäden) | Web-Karte; Open-Data-Export nicht geprüft | Für Anliegen-Wegweiser, evtl. „gemeldet in deiner Nähe“ |

Kosten einzelner Großbaustellen stehen meist nur in Drucksachen der Bürgerschaft/Bezirke (z. B. Sanierungsbeschlüsse) → redaktionell pro Vorgang, nicht flächig.

## Empfehlung
1. MVP: „Steuergeld in deinem Bezirk“ aus dem Zuwendungs-Datensatz (gefiltert nach Bezirksamt), plus Sondermittel-Beispiele aus Drucksachen. Kennzeichnen: nur Zuwendungen, nicht der ganze Haushalt.
2. Karte zunächst als „Baustellen & Reparaturen vor deiner Tür“ ohne Euro; Beträge nur dort, wo ein Vorgang (Drucksache) sie belegt.
3. Prüfen: Spalten und Bezirksanteil des Datensatzes „Zuwendungsvorgänge 2025“ (Download), Lizenz; WFS-Attribute des Baustellen-Layers; Export des Melde-Michel; ob haushalt.digital Rohdaten bietet.

## Quellen
- Zuwendungsvorgänge im Transparenzportal: https://suche.transparenz.hamburg.de/?q=Zuwendungen&groups=verwaltung-haushalt-und-steuern&sort=title_sort+asc&extras_registerobject_type=subvention
- Zuwendungsvorgänge 2025 (GovData-Eintrag): https://govdata.de/suche?format=xlsx&groups=tran&sort=title_desc&type=dataset
- HmbTG-Ausnahmen (Zuwendungen < 1.000 €, Verträge < 100.000 €): https://media.frag-den-staat.de/files/foi/356059/HmbTGPrsentation.pdf
- Sondermittel Hamburg-Mitte: https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/bezirksversammlung
- Baustellenkoordinierung FAQ: https://www.hamburg.de/verkehr/stau-und-baustellen/baustellenkoordination/faq-verkehrliche-baustellenkoordinierung
- Baustellen Wandsbek: https://www.hamburg.de/politik-und-verwaltung/bezirke/wandsbek/themen/verkehr/strassenbaustellen-im-bezirk-wandsbek
- Haushaltsplan-Entwurf 2027/2028: https://www.hamburg.de/politik-und-verwaltung/behoerden/finanzbehoerde/themen/haushalt/doppelhaushalt-2027-2028-1207756
- Melde-Michel: https://www.hamburg.de/service/info/11408497/
- beteilige.me (Abpflastern-Wettbewerb, DIPAS-basiert): https://www.hamburg.de/politik-und-verwaltung/behoerden/bukea/themen/boden-und-geologie/bodenschutz/abpflastern/was-ist-beteilige-me--1050544
