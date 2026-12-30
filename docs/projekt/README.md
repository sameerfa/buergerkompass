# Projektdokumente

Gemeinsame Ablage für alles, was kein Code ist: Entscheidungen, Konzepte, Recherchen, Testsets. Design-Regeln stehen in [`../DESIGN.md`](../DESIGN.md). Sicherheit und KI: [`../threat-model.md`](../threat-model.md). Begriffe: [`../../GLOSSARY.md`](../../GLOSSARY.md).

## Regeln
- **Neue Dokumente kommen hierher**, per Pull Request, und werden unten eingetragen.
- **Es gibt nur eine gültige Fassung.** Steht ein Dokument hier, gilt diese Fassung, nicht die Kopie im Claude-Projekt.
- **Stand und Status an den Anfang:** Datum, dazu „entschieden“, „Vorschlag“ oder „überholt“.
- **Nie hierher:** Passwörter, API-Schlüssel, Zugangsdaten, private Kontaktdaten. Alle mit Zugriff auf das Repo können alles lesen, auch ältere Fassungen.

## Entscheidungen und Vorgaben
| Dokument | Inhalt | Status |
|---|---|---|
| [redaktionsleitfaden.md](redaktionsleitfaden.md) | Regeln für alle Texte und Seitentypen | gilt, teils noch nicht gebaut |
| [fokus-feedback-dez-2026.md](fokus-feedback-dez-2026.md) | Kern der App, Design-Entscheidungen, Tagesquiz | gilt; wo der Redaktionsleitfaden neuer ist, gilt er |
| [prozess-stand-themen.md](prozess-stand-themen.md) | Wie die App den Stand eines Vorgangs zeigt | teils überholt durch den Redaktionsleitfaden (23.12.) |
| [wer-entscheidet-was.md](wer-entscheidet-was.md) | Zuständigkeiten in Hamburg und ihre Anzeige | Regel für Antworten entschieden, Rest Vorschlag |
| [testset-behoerdenantworten.md](testset-behoerdenantworten.md) | 100 eingeordnete Behördenantworten, 8 Antworten des Senats | vier Anzeigen entschieden, nicht gebaut |
| [beteiligungswege-missbrauchsschutz.md](beteiligungswege-missbrauchsschutz.md) | Echte Beteiligungswege, Regeln gegen Manipulation | Leitlinie, Stand Oktober |

## Strategie
| Dokument | Inhalt | Status |
|---|---|---|
| [thesen-hypothesen.md](thesen-hypothesen.md) | Thesen, Testplan, offener Datensatz | wird laufend gepflegt |
| [wettbewerbsanalyse.md](wettbewerbsanalyse.md) | Wettbewerb, Quellen vor Ort, Name | Stand 21.12.2026 |
| [anbindung-100-prozent.md](anbindung-100-prozent.md) | Welche Systeme für ganz Deutschland nötig wären | Schätzung |
| [datenverfuegbarkeit-tam.md](datenverfuegbarkeit-tam.md) | Datenlage in Bund, Ländern, Kommunen | Schätzung, Stand Oktober |

## Datenquellen
| Dokument | Inhalt | Status |
|---|---|---|
| [quellen-uebersicht.md](quellen-uebersicht.md) | Alle Quellen mit Bewertung | aktueller Stand, zuerst lesen |
| [quellen-bewertung.md](quellen-bewertung.md) | Ausführliche Bewertung vom November | in der Übersicht zusammengefasst |
| [plan-quellen.md](plan-quellen.md) | Pläne neben Bebauungsplänen | in der Übersicht zusammengefasst |
| [quellen-parldok-presse-udp.md](quellen-parldok-presse-udp.md) | Bürgerschaft, Presse, Stadtdaten | in der Übersicht zusammengefasst |
| [datenlage-steuergeld-instandhaltung.md](datenlage-steuergeld-instandhaltung.md) | Was zu Steuergeld offen verfügbar ist | Stand November |

## Frühe Fassungen
Nicht danach bauen, ohne den heutigen Stand im Code zu prüfen.

| Dokument | Inhalt | Status |
|---|---|---|
| [konzept-architektur-hamburg.md](konzept-architektur-hamburg.md) | Erstes Konzept mit Architektur | technischer Teil überholt |
| [prd-buergerkompass-replit.md](prd-buergerkompass-replit.md) | Anforderungen für den Replit-Prototyp | überholt |
| [ingestion-kosten.md](ingestion-kosten.md) | Laufende Technikkosten | rechnet mit Hetzner, nicht mit dem heutigen Aufbau |
