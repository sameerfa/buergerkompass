# Pläne jenseits von Bebauungsplänen: Quellen und Umbau (Stand 21.11.2026)

## Problem
„Pläne in Arbeit“ zeigt nur B-Pläne. Ursache im Code:
- `projects.items.source` kennt nur `baustelle` und `bplan`; nur `bplan` bekommt `stage: "planned"`.
- `apps/web/app/api/screens/mitreden/route.ts` filtert hart auf `id.startsWith("bp:")`.
- Drucksachen („Anträge und Beschlüsse“) werden nicht als Vorhaben verortet.

## Geprüfte Quellen (api.hamburg.de/datasets/v1, OGC API Features)
| Quelle | Inhalt | Laufende Verfahren? | Umfang | Eignung |
|---|---|---|---|---|
| `fnp_aend` | Änderungen Flächennutzungsplan | Ja, eigene Collection „Änderungen im Verfahren“ | 254 gesamt | Gut, gleiches Muster wie B-Pläne |
| `lapro_aend` | Änderungen Landschaftsprogramm | Ja, laufende Änderungsverfahren enthalten | 275 gesamt | Gut, oft Parallelverfahren zu FNP/B-Plan → verknüpfen statt doppelt zeigen |
| `radrouten_plus` | Vorzugstrassen Radschnellwege Metropolregion | Ja, noch nicht fertig geplant | 196 Segmente | Mittel: Segmente pro Route bündeln, keine förmliche Beteiligung |
| `rise_projekte` | Projekte Stadtteilentwicklung (RISE) | Teilweise | 29, nur 2 Gebiete | Gering, veraltet |
| `freiraumprojekte_innenstadt`, `verborgene_potenziale_innenstadt` | Innenstadt-Projekte | unklar | – | Prüfen |
| `radnetz` | Ausbaustand Radnetz | – | – | Evtl. „In Umsetzung“ |

## Außerhalb der Stadt-API
- **Planfeststellung (U5, A26, S4, U4 Grasbrook …)**: im UVP-Verbund (InGrid). OpenSearch-Schnittstelle existiert (`uvp-verbund.de/interface-opensearch/query?q=partner:hh&ingrid=1&detail=1`), Inhalt/Felder/Nutzungsbedingungen noch ungeprüft (robots.txt blockiert unseren Abruf; vom Server testen und Betreiber fragen). Höchster Wert für „Mitreden“: förmliche Einwendungsfristen.
- **Vorhaben aus Drucksachen**: haben wir bereits. KI-Extraktion: Vorhaben + Ort + Phase, geokodiert, mit Quelle und `reviewed=false`.

## Umbau-Skizze
1. Schema: `source` erweitern (`fnp`, `lapro`, `radroute`, `planfeststellung`, `vorhaben`), neues Feld `participation` (`none` | `possible` | `open` + `deadline`).
2. Ein generischer OGC-Adapter `ingestOgcPlans({dataset, collection, idPrefix, source, titleFn})` statt Kopie von `ingestBplaene`.
3. Mitreden-Filter: `participation !== "none"` statt `bp:`-Präfix.
4. `toDetailView`: Texte pro Plan-Art aus einer Konfiguration statt `if (source === "bplan")`.
5. UI: Plan-Art als Label, Abschnitt umbenennen bzw. Hinweis auf Datenlücke.

## Reihenfolge
1. Sofort: Label/Hinweis ehrlich machen.
2. FNP- und LaPro-Änderungen im Verfahren (gleiche API, geringer Aufwand).
3. Vorhaben aus Drucksachen (größter Nutzen vor Ort).
4. Planfeststellung über UVP-Verbund (nach Klärung der Schnittstelle).
5. Radrouten+ als „frühe Planung“.
