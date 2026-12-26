# Stand & Themen: wie Bürgerkompass zeigt, wo ein Vorgang steht

Stand: 21.11.2026 · Entscheidungen aus der UI-Überarbeitung (Mockup: https://claude.ai/artifact/VuiFWReL3zjA9ZrqA3kmE4, Runde 2)

## Entscheidungen

- **Projekte-Liste:** Thema und Stand sind beide sichtbar, aber nur als **Filter** oben. Pro Zeile kein Fortschrittsbalken; die Zeile zeigt Themen-Icon, Titel und eine Zeile „wer + was + wann“ (z. B. „Antrag von SPD + Grüne · 3. Nov.“).
- **Detail-Sheet** bleibt wie im Mockup: Themen-Tag, Titel, ein Satz, Kacheln „Wer will das?“ / „Wer entscheidet?“, Zeitleiste „Wo steht das?“ mit „Hier steht es“.
- **Keine einheitliche 5-Stufen-Leiter.** Vorgänge laufen auf verschiedenen Wegen; die Zeitleiste im Sheet folgt dem echten Weg des Vorgangs.

## Spuren (statt einer Leiter)

| Spur | Schritte | Quelle im Datenmodell |
|---|---|---|
| **Fragen & Antworten** | Frage gestellt → beantwortet | Kleine/Große Anfrage, Auskunftsersuchen → Antwort |
| **Anträge** | Gefordert → In Beratung (optional) → Entschieden → Umsetzung | Antrag (auch interfraktionell, eilig) → Beschlussempfehlung/Ausschuss → Beschluss → Mitteilung Bezirksamt |
| **Empfehlung an eine Fachbehörde** | … → Entschieden (als Empfehlung) → **Antwort der Behörde** (Frist) → Umsetzung nur bei Zustimmung | Beschluss nach § 27 BezVG |
| **Vorlagen der Verwaltung** | Vorgelegt → In Beratung → Entschieden → Umsetzung | Beschlussvorlage, Vorlage |
| **Bebauungsplan** | eigene Spur nach Baurecht (Aufstellung → frühzeitige Beteiligung → öffentliche Auslegung → Abwägung → Feststellung) | Bauleitplanung; Beteiligungsfenster sind hier |
| **Baustelle** | direkt „Wird umgesetzt“ → Fertig | Baustellen-API |

Info vom Amt, Antwort, Bericht sind **Updates an einem Vorgang**, keine eigene Stufe.
Bürger-Eingaben: eigener Einstieg („Anliegen von Bürger:innen“), danach wie Anträge, soweit das Gremium sie behandelt.

**Filter auf Projekte:** „Fragen“ als eigener Chip (getrennt) + vier Stufen Gefordert · Beratung · Entschieden · Umsetzung.

## „Entschieden“ immer mit Ergebnis

- **angenommen · verbindlich**: Angelegenheit in Zuständigkeit des Bezirksamts, Beschluss bindet das Bezirksamt (§ 19 Abs. 2 BezVG).
- **angenommen · als Empfehlung**: nicht Zuständigkeit des Bezirksamts; Empfehlung an die zuständige Behörde (§ 27 Abs. 1 BezVG). Nicht bindend, aber die Behörde muss binnen **sechs Wochen** mitteilen, ob und wie sie sie berücksichtigt (§ 27 Abs. 2 BezVG).
- **abgelehnt**, **zurückgezogen**, **erledigt**, **an Senat gezogen (Evokation, § 42 BezVG)**: Endzustände, die genauso sichtbar sind wie Zustimmung.

Bei Empfehlungen zeigt das Sheet: „Antwort fällig bis ca. [Beschlussdatum + 6 Wochen]“. Ist die Frist ohne Antwort-Dokument verstrichen, neutral: „Antwort überfällig“ (keine Wertung).

## Ehrlichkeitsregeln

1. Ein Schritt gilt erst als erreicht, wenn es dazu ein Dokument gibt. Sonst: „Antrag gestellt am …“, nicht „läuft“.
2. Die Drucksachenart sagt, wo **dieses Papier** steht, nicht was aus dem Thema wurde. Bis Papiere zu Vorgängen verknüpft sind, eine Zeitleiste pro Papier.
3. „Als Nächstes“ nur, wenn Gremium/Termin in den Daten stehen; sonst „kann folgen“ ohne Datum.
4. Neutralität: Ablehnung wird genauso dargestellt wie Annahme; keine Farbe für „gut/schlecht“.

## Themen

Die 6 Themen aus dem PRD (Wohnen & Stadtentwicklung · Verkehr & Mobilität · Familie & Bildung · Klima & Umwelt · Geld & Verwaltung · Leben & Zusammenhalt). Ein Thema pro Vorgang, höchstens zwei.
Zuordnung: zuerst Stichwort-Regeln (Parken, Radweg → Verkehr; Kita, Schule → Familie; Baum, Grünfläche → Klima), sonst automatisch über die Draft-Pipeline und als „automatisch zugeordnet“ gekennzeichnet.

## Datenprüfung (21.11.2026)

**Was unsere Ingestion heute bekommt (Code geprüft, `packages/domains/decisions/src/ingest.ts`):** Der bv-hh-RSS-Feed liefert je Drucksache nur Nummer, Titel, Art (`category`), Bezirk, Textauszug, Datum und Link. **Kein Abstimmungsergebnis, keine Beratungsfolge, keine Verknüpfung zu anderen Drucksachen, kein Hinweis auf § 19 vs. § 27.**

**Was es in den Primärquellen gibt:**
- Die Drucksachen selbst (PDF aus ALLRIS) enthalten einen Kopf „Beratungsfolge: Gremium · Datum“, z. B. Bergedorf 22-0526, Hamburg-Nord 20-1064. Das ist der **geplante** Weg, kein Ergebnis.
- Ergebnisse stehen in den **Protokollen** der Bezirksversammlungen und Ausschüsse; hamburg.de bietet für alle 7 Bezirke Sitzungstermine, Einladungen, Protokolle und öffentliche Drucksachen online an (ALLRIS). Struktur/Maschinenlesbarkeit dort noch ungeprüft.
- Landesebene zum Vergleich: Die vorläufigen Beschlussprotokolle der Bürgerschaft listen je Drucksachennummer das Ergebnis („angenommen“, „abgelehnt“, „überwiesen an den Ausschuss …“) mit Link auf die Drucksache: gut parsebar.
- § 19 vs. § 27: kein Datenfeld. Möglicherweise am Petitum erkennbar (Adressat „zuständige Fachbehörde“, Nennung des Paragrafen). Ungeprüft.

**Folge für MVP vs. Ausbau:**
- **Jetzt baubar:** Spuren nach Drucksachenart, „Fragen“ getrennt, „wer hat es eingebracht“ (Art + Fraktionen im Titel/Auszug), Themen, ehrliche Texte („Antrag gestellt am …“). „Entschieden“ nur, wenn ein Beschluss-Dokument im Feed auftaucht (z. B. Beschlussempfehlung/Mitteilung mit Bezug).
- **Braucht neue Quelle:** Ergebnis (angenommen/abgelehnt/überwiesen), verbindlich vs. Empfehlung, Antwortfrist der Behörde, Gruppierung zu Vorgängen → ALLRIS der Bezirke direkt (Vorlagen-Detailseite + Protokolle) bzw. OParl-Freischaltung (siehe [quellen-bewertung.md](quellen-bewertung.md), Punkt 6).
- **Geklärt am 21.12.2026:** Ja, beide Detailseiten zeigen Beratungen **mit Ergebnis** (z. B. „ungeändert beschlossen“, „überwiesen“, „zur Kenntnis genommen“) und Bezüge zwischen Drucksachen (ALLRIS: Feld „Bezüglich“; bv-hh: „Unter derselben Nummer“, z. B. 23-1810 → 23-1810.1). Das Ergebnis und die Gruppierung zu Vorgängen brauchen also **keine neue Quelle**, sondern nur das Auslesen der bv-hh-Detailseite. Gesehen an einer bv-hh-Seite live und mehreren ALLRIS-Seiten im Suchindex; vor dem Bau an ca. 20 Drucksachen aus allen Bezirken prüfen. Weiter offen: verbindlich vs. Empfehlung und Antwortfrist.
- **Code-Prüfung 21.12.2026 (main, 3769b87):** Das Ergebnis wird nur teilweise genutzt. `page.ts` liest die Protokolltexte („Aus den Sitzungen“) in `papers.sessions`; sie gehen als Text an die KI und an die Kontaktlogik. Die Karte „Beratungsreihenfolge“ mit dem festen Ergebnis wird nicht gelesen. Zeitleiste und Stand (`vorgang.ts`, `kinds.ts`) richten sich nur nach der Papierart. `fetchBody` liest eine erfolgreich gelesene Seite nie erneut, spätere Ergebnisse kommen also nicht an. **PR #91 (offen, noch nicht gemergt)** behebt das: Ergebnis als eigenes Feld, nächtliches erneutes Lesen, Zeitleiste „Entschieden“ mit Ergebnis. Regel: Nur Bezirksversammlung oder Hauptausschuss entscheiden, ein Ausschussbeschluss ist ein Zwischenschritt. Offen: In Altona und Hamburg-Nord entscheiden Ausschüsse oft abschließend (z. B. 22-2232, 22-2731); solche Vorgänge bleiben vorerst „In Beratung“.
- Zuständigkeit je Thema (z. B. Bewohnerparken: Bezirksamt oder Fachbehörde) einmal redaktionell klären.

## Quellen

- § 19 Abs. 2 und § 27 BezVG, zitiert in Drucksache 23-01366 (Hamburg-Nord): https://cduhh.de/wp-content/uploads/2025/09/23-01366.docx
- Kommentar zu § 27 BezVG (Empfehlungsrecht, Anfragen an Fachbehörden): https://epub.sub.uni-hamburg.de/epub/volltexte/2012/14298/pdf/anm_27.pdf
- Vereinbarung über die Informationspflicht (u. a. § 42 BezVG Evokation): https://www.hamburg.de/resource/blob/1022350/cbbe4129c2a042725b2885e3afe9b598/vereinbarung-ueber-die-informationspflicht-data.pdf
- Beispiel Beratungsfolge, Drucksache 22-0526 Bergedorf: https://www.hamburg.de/resource/blob/1128004/d18be775df7bca087fa6508ff1c29459/gojenberg-drucksache-22-0526-data.pdf
- Beispiel Beratungsfolge, Drucksache 20-1064 Hamburg-Nord: https://gruene-nord.de/userspace/HH/galnord/Bilder/Fraktion/ausschuesse/150319_Antwort_Nicht-EU-BuergerinnenInBezirkspolitikEinbinden.pdf
- Bezirksversammlungen online (Protokolle, Drucksachen aller 7 Bezirke): https://www.hamburg.de/service/info/111290086/
- Beispiel Ergebnisse „angenommen“ / „überwiesen“ / „abgelehnt“, Beschlussprotokolle Bürgerschaft: https://www.hamburgische-buergerschaft.de/contentblob/18512744/46b0164cb648814fc72fa6dce177dfe0/data/85-vorlaeufiges-beschlussprotokoll.pdf
