# Projektdokumente

Gemeinsame Ablage für alles, was kein Code ist: Entscheidungen, Konzepte, Recherchen, Testsets. Design-Regeln stehen in [`../DESIGN.md`](../DESIGN.md).

## Regeln
- **Neue Dokumente kommen hierher**, per Pull Request, und werden unten eingetragen.
- **Es gibt nur eine gültige Fassung.** Steht ein Dokument hier, gilt diese Fassung, nicht die Kopie im Claude-Projekt.
- **Stand und Status an den Anfang:** Datum, dazu „entschieden“, „Vorschlag“ oder „überholt“.
- **Nie hierher:** Passwörter, API-Schlüssel, Zugangsdaten, private Kontaktdaten. Alle mit Zugriff auf das Repo können alles lesen, auch ältere Fassungen.

## Schon hier
| Dokument | Inhalt | Status |
|---|---|---|
| [redaktionsleitfaden.md](redaktionsleitfaden.md) | Regeln für alle Texte und Seitentypen | gilt, teils noch nicht gebaut |
| [fokus-feedback-dez-2026.md](fokus-feedback-dez-2026.md) | Kern der App, Design-Entscheidungen, Tagesquiz | gilt; wo der Redaktionsleitfaden neuer ist, gilt er |
| [prozess-stand-themen.md](prozess-stand-themen.md) | Wie die App den Stand eines Vorgangs zeigt | teils überholt durch den Redaktionsleitfaden (23.12.) |
| [wer-entscheidet-was.md](wer-entscheidet-was.md) | Zuständigkeiten in Hamburg und ihre Anzeige | Vorschlag |
| [testset-behoerdenantworten.md](testset-behoerdenantworten.md) | 100 eingeordnete Behördenantworten | Vorschlag |

## Noch nur im Claude-Projekt
Verweise der Form `claude/<name>.md` meinen diese Dokumente.

- `thesen-hypothesen.md`: Thesen, Testplan, offener Datensatz
- `wettbewerbsanalyse.md`
- `quellen-uebersicht.md`: aktueller Stand aller Datenquellen; fasst `quellen-bewertung.md`, `plan-quellen.md` und `quellen-parldok-presse-udp.md` zusammen
- `anbindung-100-prozent.md`, `datenverfuegbarkeit-tam.md`: Ausweitung über Hamburg hinaus
- `beteiligungswege-missbrauchsschutz.md`
- `datenlage-steuergeld-instandhaltung.md`
- `ingestion-kosten.md`: rechnet mit Hosting bei Hetzner, nicht mit dem heutigen Aufbau
- `konzept-architektur-hamburg.md`, `prd-buergerkompass-replit.md`: frühe Fassungen, der technische Teil ist überholt
