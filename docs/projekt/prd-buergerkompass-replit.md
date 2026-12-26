# Product Requirement Document: Bürgerkompass (v2.2 — MVP 2.1)

**An den Replit Agent:** Dies ersetzt eine frühere Version dieses Dokuments.

**Neu in v2.2 (Nutzerfeedback vom 21.11.2026):** Die App war zu informationslastig, es fehlte der Spaß an der Teilhabe. Neu sind:
1. **„Ich hab ein Anliegen“**: ein Wegweiser zum richtigen amtlichen Kanal, z. B. zum Melde-Michel (siehe 4.8).
2. **„Schätz mal“**: eine wöchentliche Schätzfrage zu echten Kosten (4.9).
3. **„Fertig geworden“**: Karten für abgeschlossene Vorgänge (4.10).
4. **Mitmach-Aktionen von Partnern**, z. B. Namensfindung, mit einer bewussten Ausnahme von den Regeln „keine Kommentare“ und „kein Upvote“ (4.11).
5. **„Steuergeld in deinem Bezirk“** und **„Baustellen vor deiner Tür“** (4.12).

Weniger Text pro Karte (4.3).

Aus v2.1 bleiben unverändert: kein eigenes Ideen-System mit simuliertem Status, keine Punkte, Level oder Streaks, Missbrauchsschutz und Neutralität.

Baue eine Web-App (idealerweise als Progressive Web App, mobile-first). Wo dieses Dokument keine feste Technologie vorschreibt, triff die für Replit idiomatische Wahl.

---

## 1. Produkt in einem Satz

**Bürgerkompass** hilft Menschen, lokale und landespolitische Prozesse in ihrer Stadt zu verstehen, personalisiert nach Wohnort und Lebensthemen. Die App zeigt, wo es gerade echte, laufende Gelegenheiten gibt, sich einzubringen, und macht mit leichten, ehrlichen Formaten Lust aufs Wiederkommen. Pilotregion: **Hamburg**.

Tagline: *„Nur Fakten. Deine Perspektive.“*

Ton: seriös in der Sache, zugänglich und gern auch spielerisch in der Form. Kein Behörden-Deutsch, keine Boulevard-Vereinfachung, keine Spielemechanik, die die Seriosität untergräbt. Spaß entsteht durch Neugier (Schätzen, Mitmachen, Ergebnisse sehen), nicht durch Punkte.

## 2. Zielgruppe & Pilotregion

Erwachsene und politisch interessierte Jugendliche ab 16 (Hamburger Wahlalter) ohne Vorwissen über politische Abläufe. Pilotregion Hamburg: die Bürgerschaft als Landesparlament plus die 7 Bezirke (Hamburg-Mitte, Altona, Eimsbüttel, Hamburg-Nord, Wandsbek, Bergedorf, Harburg) als kommunale Ebene.

## 3. Umfang dieses Builds — bitte genau einhalten

**In Scope (jetzt bauen):**
- Startbildschirm „Heute“: Änderungen bei beobachteten Vorgängen, dazu je eine Karte „Schätz mal“, „Mitmach-Aktion“ und „Fertig geworden“ (4.1)
- Lernbereich (gamifiziert nach Kompetenz, nicht nach Punkten; ohne Konto nutzbar)
- Personalisierter Vorgangs-Feed (ohne Konto nutzbar), mit kompakteren Karten
- Bereich „Steuergeld & Baustellen“ als Ansicht in „Aktuell“ (4.12)
- Politiker:innen folgen, personalisiert nach Themen
- „Mitmachen“ mit drei Teilen: Mitmach-Aktionen von Partnern (4.11), „Ich hab ein Anliegen“ (4.8) und echte amtliche Gelegenheiten (4.5)
- Unverbindliche Tendenz-Abstimmung zu Vorgängen (Schutzregeln aus 4.3)
- Ehrliches Fortschritts-Dashboard, nur aus echten Interaktionen
- Einfache Moderationsansicht (Admin, passwortgeschützt) für Vorschläge zu Mitmach-Aktionen und zum Pflegen von Schätzfragen

**Bewusst NICHT in diesem Build:**
- **Kein eigenes „Idee einreichen“ mit Bearbeitungsstatus.** Es gibt keine amtliche Datenquelle für den Status einer selbst eingereichten Idee; ein simulierter Status wäre Täuschung. Den Wunsch nach einem niedrigschwelligen Einreichen erfüllt stattdessen der Wegweiser „Ich hab ein Anliegen“ (4.8), der zum zuständigen amtlichen Kanal führt. Die Rückmeldung kommt dann von dort.
- **Kein Punkte-, Level- oder Streak-System**, keine Badges, keine Ranglisten von Nutzer:innen. Auch „Schätz mal“ vergibt keine Punkte und zeigt keine Bestenliste.
- **Keine öffentlichen Kommentare oder Diskussionsbereiche zu Vorgängen.** Einzige, eng begrenzte Ausnahme: Kurzvorschläge in Mitmach-Aktionen von Partnern, vorab moderiert (4.11).
- **Kein allgemeines Upvote.** Einzige Ausnahme: das Unterstützen von Vorschlägen innerhalb einer Mitmach-Aktion, mit den Schutzregeln aus 4.11.
- **Keine Ein-Klick-Stellungnahmen, keine vorformulierten Volltexte, keine KI-Generierung von Stellungnahmen oder Eingaben.** Erlaubt ist nur die Schreibhilfe aus 4.5.
- **Keine Kampagnenfunktionen:** keine bezahlte oder redaktionelle Hervorhebung einzelner amtlicher Gelegenheiten, keine Teilen-Aufrufe mit Wertung, keine Push-Texte wie „Stoppt Projekt X“. Mitmach-Aktionen sind kein Kampagnenkanal: Partner dürfen nur offene Fragen stellen, keine Positionen bewerben (4.11).
- **Keine echte eID-/Online-Ausweisfunktion-Integration**, keine Unterschriftensammlung, keine Stimmabgabe mit Rechtswirkung, keine Einreichung im Namen von Nutzer:innen.
- **Keine funktionierenden externen Links oder Formular-Übermittlungen** zu offiziellen Plattformen (Bauleitplanung Online / DiPlanBeteiligung, Eingabendienst der Bürgerschaft, Melde-Michel): Platzhalter mit klarer Beschriftung („führt zur offiziellen Plattform, hier nur zur Illustration“).
- **Keine Live-Anbindung an Behörden-APIs oder Datensätze** (Zuwendungen, Baustellen). Arbeite mit den Beispieldaten aus Abschnitt 6, baue die Datenzugriffsschicht aber getrennt vom UI (Service-/Repository-Modul).
- **Keine Karte „Euro für Instandhaltung pro Straße“.** Dafür gibt es keine verknüpfbaren offenen Daten (siehe [datenlage-steuergeld-instandhaltung.md](datenlage-steuergeld-instandhaltung.md)). Beträge nur, wo eine Quelle sie belegt.
- **Keine Web-Push-Benachrichtigungen in diesem Build.** Wiederkehr wird in-app über „Seit deinem letzten Besuch“ unterstützt. Die Datenstruktur soll Benachrichtigungen später erlauben (Ereignis-Typen siehe 5).
- Zahlungen, Werbung, Social-Login mit Drittanbieter-Tracking.

## 4. Funktionale Anforderungen

### 4.1 Heute — Startbildschirm
Reihenfolge von oben nach unten:
1. Fortschritts-Dashboard (4.6), kompakt in einer Zeile.
2. **„Seit deinem letzten Besuch“**: Vorgänge mit `changed = true`, je mit Headline, „Neu: …“-Satz, Schritt X von 7 und ggf. offener Gelegenheit. Ist die Liste leer, steht dort: „Aktuell keine neuen Änderungen bei deinen Themen.“
3. **„Schätz mal“-Karte** (4.9): die aktuelle Wochenfrage.
4. **Mitmach-Aktion** (4.11): die laufende Aktion mit der nächsten Frist im Bezirk der Nutzer:in (oder ganz Hamburg). Wenn keine Aktion läuft, entfällt die Karte.
5. **„Fertig geworden“** (4.10): höchstens eine Karte, der zuletzt abgeschlossene Vorgang im Bezirk oder zu gewählten Themen.
6. Teaser: nächste Lern-Mission; gefolgte Politiker:innen bzw. Vorschlag.

Änderungen und Meldungen müssen aus echten Datenänderungen kommen oder im MVP klar als Beispiel gekennzeichnet sein.

### 4.2 Lernen — „Demokratie-Missionen“
Unverändert gegenüber v2.1:
- Mindestens 4 Lernpfade, jeweils ein Alltags-Szenario und 2–4 Multiple-Choice-Fragen.
- Nach jeder Antwort sofortiges Feedback mit Erklärung.
- Fortschritt pro Pfad als Fortschrittsring. Ein Pfad gilt als abgeschlossen, wenn mindestens die Hälfte der Fragen richtig beantwortet wurde.
- Keine Ranglisten, Levels, Streaks oder Badges.

### 4.3 Aktuell — personalisierter Vorgangs-Feed
- Nutzer:in wählt Bezirk (oder „Ganz Hamburg“) und Themen (4.7). Oben ein Umschalter mit drei Ansichten: **Vorgänge** · **Steuergeld** · **Baustellen** (die letzten beiden: 4.12).
- **Kompaktere Karten (neu):** Die geschlossene Karte zeigt nur:
  - Headline (Emoji + kurzer Satz)
  - Beleg-Zeile (amtlicher Titel, Aktenzeichen, Gremium), klein, nie weglassen
  - **Was bedeutet das für dich?** (1 Satz)
  - 7-stufigen Fortschrittsbalken mit „Du bist hier“
  - ggf. das Banner zur offenen Gelegenheit
- Alles Weitere steht hinter „Mehr dazu“, in dieser Reihenfolge:
  - Was passiert? (1–2 Sätze)
  - Nächster Schritt (Klartext)
  - **Wer entscheidet?** (Verbindlichkeit: „Bezirk entscheidet“ / „Bezirk empfiehlt, entscheidet: Fachbehörde X“ / „Senat hat das Verfahren übernommen“)
  - Kosten, falls belegt: Betrag plus Quelle (Drucksache), sonst weglassen
  - Pro- und Kontra-Sätze
  - Tendenz-Abstimmung
- **Tendenz-Abstimmung, Schutzregeln (unverändert):**
  - einmal pro Gerät bzw. Konto und Vorgang, mit Ratenbegrenzung
  - Ergebnisbalken erst ab Mindestzahl (Standard 30), darunter: „Noch zu wenige Stimmen für ein Ergebnis.“
  - immer mit Teilnehmerzahl und dem Hinweis „Nicht repräsentativ · keine Rechtswirkung · nur ein Stimmungsbild der App-Nutzer:innen.“
  - Stimmspitzen sichtbar markieren
  - Seed-Werte als Beispieldaten kennzeichnen
- „Verfolgen“-Stern pro Karte, zählt ins Dashboard.
- Gibt es für einen Bezirk keine Daten, das klar kommunizieren.

### 4.4 Politiker:innen folgen — personalisiert
Unverändert gegenüber v2.1:
- Reihenfolge im Profil: zuerst Themen-Übereinstimmung, dann Entscheidungen, dann Rohzahlen.
- „Folgen“-Button pro Profil.
- Abstimmungen nur faktisch darstellen, ohne wertende Labels und ohne Ranglisten.

### 4.5 Mitmachen — echte amtliche Gelegenheiten
Unverändert gegenüber v2.1, jetzt als dritter Abschnitt im Tab „Mitmachen“ (unter Aktionen und Anliegen):
- Neutrale Sortierung: Frist zuerst, dann Relevanz.
- Gelegenheits-Typen:
  - **Stellungnahme**, mit Schreibhilfe „So schreibst du eine wirksame Stellungnahme“, ohne generierten Text
  - **Sitzung**, mit „Termin merken“
  - **Eingabe**, immer verfügbar
- Jede Gelegenheit nennt ihre Wirkung in einem Satz.
- Darunter: Stufen-Übersicht, Info-Kasten zum Bürgerbegehren (nicht interaktiv) und ein Link zur Regelseite.

### 4.6 Fortschritts-Dashboard „Dein Bürgerkompass“
Vier Werte, ausschließlich aus echten Interaktionen:
- 🧭 **Hamburg verstehen**: abgeschlossene Lern-Module (von 4)
- 🏛 **Politik verfolgen**: über den Stern verfolgte Vorgänge
- 💬 **Mitgestalten**: genutzte Gelegenheiten. Neu zählen auch eingereichte Vorschläge und Unterstützungen in Mitmach-Aktionen sowie Klicks im Anliegen-Wegweiser auf einen amtlichen Kanal.
- 👤 **Politiker:innen**: gefolgte Profile

„Schätz mal“ fließt **nicht** ins Dashboard ein (kein Punktezähler durch die Hintertür). Kein Wert darf durch etwas anderes als eine echte Nutzer:in-Aktion steigen.

### 4.7 Themen-Taxonomie
🏠 Wohnen & Stadtentwicklung · 🚲 Verkehr & Mobilität · 👶 Familie & Bildung · 🌳 Klima & Umwelt · 💰 Geld & Verwaltung · 🏥 Leben & Zusammenhalt

### 4.8 „Ich hab ein Anliegen“ — Wegweiser (neu)
Ein Button oben in „Mitmachen“ (und als kleiner Link auf „Heute“). Ein kurzer Ablauf mit höchstens 3 Fragen führt zum zuständigen amtlichen Kanal. Die App speichert und versendet **nichts**.

**Frage 1: Was trifft am ehesten zu?**
- **Etwas ist kaputt oder verschmutzt** (Laterne, Schlagloch, Spielgerät, Bank, Müll) → **Melde-Michel** der Stadt. Hinweis: „Die Stadt bearbeitet und beantwortet alle Meldungen; du bekommst die Rückmeldung direkt von dort.“ Bei Müll zusätzlich: Stadtreinigung.
- **Ich habe eine Idee oder einen Wunsch für meinen Stadtteil** → weiter zu Frage 2.
- **Ich bin mit einer Entscheidung oder Behörde unzufrieden** → **Eingabe an die Bürgerschaft** (bzw. Eingaben an die Bezirksversammlung), mit Wirkungssatz.
- **Ich habe eine Frage an die Verwaltung** → Behördennummer 115 / Chatbot „Frag den Michel“ (Platzhalter).

**Frage 2: Worum geht es?** Auswahl aus der Themen-Taxonomie und Bezirk. Ergebnis: die passenden Wege nebeneinander, jeweils mit Wirkungssatz.
- **Bürgerfragestunde** der Bezirksversammlung: nächster Termin aus den Seed-Daten, Button „Termin merken“
- **Zuständige Abgeordnete** nach Bezirk und Thema: Link zum Profil (4.4)
- **Eingabe an die Bezirksversammlung**
- falls vorhanden: eine **laufende Mitmach-Aktion** zum Thema (4.11)
- falls vorhanden: ein **laufender Vorgang** zum Thema (Link in den Feed)

Am Ende steht immer ein Satz zur Erwartung: „Die Bürgerkompass-App leitet dich nur weiter. Ob und wie dein Anliegen umgesetzt wird, entscheidet die zuständige Stelle.“

Jeder Klick auf einen amtlichen Kanal zählt ins Dashboard (Mitgestalten) und als Messgröße „Weiterleitung je Weg“.

### 4.9 „Schätz mal“ (neu)
- Eine Frage pro Woche, redaktionell gepflegt über die Admin-Ansicht.
- Aufbau: Frage zu echten Kosten oder Zahlen aus Hamburg (z. B. „Was kostet die Sanierung der drei Spielplätze in St. Georg?“), drei Antwortoptionen, eine davon richtig.
- Nach dem Tipp folgen:
  - die Auflösung mit **Quelle** (Drucksache/Aktenzeichen bzw. Datensatz)
  - ein **Vergleichssatz** zur Einordnung („etwa so viel wie 90 neue Parkbänke“)
  - ein Link zum zugehörigen Vorgang, falls vorhanden
- Antwort einmal pro Gerät/Konto. Gespeichert werden nur, ob und was getippt wurde (für eine anonyme Verteilung „So haben andere geschätzt“, ab Mindestzahl 30).
- **Keine** Punkte, Trefferquote, Serien oder Bestenlisten. Frühere Fragen stehen als Archiv unter „Lernen“.
- Jede Frage braucht im Datenmodell eine Pflicht-Quelle. Ohne Quelle lässt sich die Frage nicht veröffentlichen.

### 4.10 „Fertig geworden“ (neu)
- Wenn ein Vorgang Stufe 6 (Umsetzung) erreicht und `abgeschlossen = true` ist, entsteht eine Abschluss-Karte.
- Inhalt:
  - Headline („Radweg Altonaer Balkon ist freigegeben“)
  - Zeitstrahl in einer Zeile (Antrag Jahr → fertig Jahr, Dauer)
  - belegte Kosten, falls vorhanden
  - ggf. **Wirkung der Beteiligung**, z. B. „14 Stellungnahmen · 2 Änderungen am Plan“; nur wenn eine amtliche Quelle das nennt (z. B. Abwägungsergebnis), sonst weglassen
  - Beleg-Zeile
- Nutzer:innen, die den Vorgang verfolgt haben, sehen die Karte zuerst.

### 4.11 Mitmach-Aktionen von Partnern (neu)
Leichte, einmalige Beteiligungen mit spielerischem Charakter, z. B. Namen für einen Platz, eine Haltestelle oder einen Park finden, zwischen Entwürfen für eine Sitzbank wählen oder Ideen für ein Stadtteilfest sammeln. Vorbild: die Diskussion der Hochbahn über Stationsnamen. Sie ersetzen keine amtlichen Verfahren und stehen in der App getrennt davon.

**Pflichtregeln (nicht verhandelbar):**
1. **Nur echte Partner** (Bezirksamt, öffentliche Unternehmen wie die Hochbahn, Stadtteilbüro, Verein mit Bezug zum Ort) stellen Fragen. Jede Aktion zeigt sichtbar: „Aktion von [Partner]“.
2. **Zusage zur Rückmeldung:** Der Partner sagt vorher, was mit dem Ergebnis passiert (z. B. „Wir wählen aus den Top 5 und melden uns hier bis 31.01. zurück“). Diese Zusage steht auf der Aktion. Nach Ende der Aktion ist ein Ergebnis-Text Pflicht. Bis er vorliegt, steht dort: „Ergebnis steht noch aus. Zugesagt bis: [Datum].“
3. **Nur offene Fragen, keine Positionen:** Aktionen dürfen nicht für oder gegen ein laufendes politisches Vorhaben werben. Strittige Themen gehören in die amtlichen Verfahren (4.5).
4. **Vorschläge statt Kommentare:** Nutzer:innen können einen Kurzvorschlag einreichen (max. 80 Zeichen plus optional 200 Zeichen Begründung). Es gibt keine Antworten auf Vorschläge und keine Threads.
5. **Vorab-Moderation:** Vorschläge werden erst nach Freigabe in der Admin-Ansicht sichtbar. Ablehnungsgründe stehen auf der Regelseite (beleidigend, Werbung, personenbezogen, themenfremd, doppelt).
6. **Unterstützen mit Schutz:** Eine Unterstützung pro Gerät bzw. Konto und Vorschlag, höchstens 3 Unterstützungen pro Person und Aktion, mit Ratenbegrenzung. Stimmspitzen werden sichtbar markiert. Zähler werden erst ab 10 Unterstützungen angezeigt. Bei Auswahl-Aktionen (Entwurf A/B/C) gelten die Regeln der Tendenz-Abstimmung.
7. **Ehrliche Kennzeichnung:** „Unverbindliches Stimmungsbild der App-Nutzer:innen. Die Entscheidung trifft [Partner].“
8. **Konto erforderlich** für Vorschläge (Magic-Link reicht), nicht für das Ansehen.

**Ablauf einer Aktion:** Ankündigung → Vorschläge sammeln (Frist) → optional Abstimmen über die Top-Vorschläge (Frist) → Ergebnis des Partners. Der aktuelle Schritt wird wie der Prozessbalken der Vorgänge angezeigt, aber mit 4 Stufen.

### 4.12 Steuergeld & Baustellen (neu, Ansichten in „Aktuell“)
**Steuergeld in deinem Bezirk**
- Liste der Förderungen (Zuwendungen und bezirkliche Sondermittel) im gewählten Bezirk: Empfänger, Zweck in einem Satz, Betrag, Jahr, bewilligende Stelle, Beleg (Datensatz bzw. Drucksache).
- Oben eine Summe pro Jahr und Bezirk sowie 3 kurze Beispiele („2.500 € für den Nachbarschaftsgarten …“).
- Fester Hinweis: „Gezeigt werden Fördergelder (Zuwendungen und Sondermittel), nicht der gesamte Haushalt. Straßen, Schulen und Personal laufen über andere Haushaltsposten.“
- Der Ort wird nur auf Bezirksebene angegeben. Keine Kartenpunkte, die eine Genauigkeit vortäuschen.

**Baustellen vor deiner Tür**
- Karte bzw. Liste aktueller Baustellen im Bezirk: Ort, Zweck (Sanierung, Leitungsbau, Radweg …), Zeitraum, Träger.
- **Kosten nur, wenn eine Quelle sie belegt** (Verknüpfung zu einem Vorgang mit Drucksache), sonst ohne Betrag. Kein „geschätzt“.
- Einordnungssatz: „In Hamburg sind jedes Jahr rund 2.000 Baustellen allein für Instandhaltung und Sanierung nötig.“

## 5. Datenmodell

```
Region        { id, name, typ: "bundesland" | "bezirk" }
Gremium       { id, name, region_id, typ: "parlament" | "bezirksversammlung" | "ausschuss" }
Themenkategorie{ id, key, label, icon }
Vorgang       { id, aktenzeichen, headline, titel_amtlich, gremium_id, themen: [key],
                stage: 0-6, naechster_schritt, zusammenfassung, bedeutung_fuer_dich,
                verbindlichkeit: "bezirk_entscheidet" | "bezirk_empfiehlt" | "senat_evoziert" | "land",
                zustaendig_text: string | null,
                kosten_eur: int | null, kosten_quelle: string | null,
                pro, kontra, poll_ja, poll_nein,
                changed: bool, change_text: string | null,
                abgeschlossen: bool, abschluss: null | { headline, start_jahr, ende_jahr,
                                                          beteiligung_text: string | null, quelle },
                gelegenheit: null | { typ: "stellungnahme" | "sitzung" | "eingabe", text, cta_label, wirkung } }
TendenzStimme { id, vorgang_id, stimme: "ja" | "nein", geraet_oder_konto_hash, zeitstempel }
Person        { id, name, fraktion, bezirk, themen: [key], stats: {...},
                aktivitaeten: [{ vorgang_id, stimme }] }
Lernpfad      { id, titel, szenario, fragen: [{ frage, optionen, richtig_index, erklaerung }] }

Schaetzfrage  { id, woche, frage, optionen: [string], richtig_index, aufloesung, vergleich,
                quelle (Pflicht), vorgang_id: null | id, status: "entwurf" | "live" | "archiv" }
SchaetzTipp   { id, frage_id, option_index, geraet_oder_konto_hash, zeitstempel }

Partner       { id, name, typ: "bezirksamt" | "oeffentliches_unternehmen" | "stadtteilbuero" | "verein",
                bezirk: null | id, kontakt_intern }
Aktion        { id, partner_id, titel, frage, bezirk: null | id, themen: [key],
                typ: "vorschlaege" | "auswahl", optionen: [string] | null,
                phase: "angekuendigt" | "sammeln" | "abstimmen" | "ergebnis_ausstehend" | "abgeschlossen",
                frist_sammeln, frist_abstimmen: null | date,
                zusage_text, zusage_bis: date, ergebnis_text: null | string }
Vorschlag     { id, aktion_id, text (≤80), begruendung (≤200) | null, konto_id,
                status: "eingereicht" | "freigegeben" | "abgelehnt", ablehnungsgrund: null | string,
                zeitstempel }
Unterstuetzung{ id, vorschlag_id, geraet_oder_konto_hash, zeitstempel }

Foerderung    { id, bezirk, empfaenger, zweck, betrag_eur, jahr, bewilligt_von,
                art: "zuwendung" | "sondermittel" | "quartiersfonds", quelle }
Baustelle     { id, bezirk, ort_text, lat, lng, zweck, start, ende, traeger,
                vorgang_id: null | id }

Ereignis      { id, typ: "vorgang_status" | "aktion_neu" | "aktion_ergebnis" | "schaetzfrage_neu" | "vorgang_fertig",
                bezug_id, zeitstempel }   // Grundlage für "Seit deinem letzten Besuch" und spätere Benachrichtigungen

Nutzer        { id, wohnort_bezirk, interessen: [key], gefolgte_personen, beobachtete_vorgaenge,
                genutzte_gelegenheiten, anliegen_weiterleitungen: [{ kanal, zeitstempel }],
                lernfortschritt, letzter_besuch }
```

Weiterhin kein `Idee`-Entity mit Bearbeitungsstatus und keine Kommentare zu Vorgängen. Vorschläge existieren nur innerhalb einer Partner-Aktion. Stimmen, Tipps und Unterstützungen speichern nur Hashes.

## 6. Beispiel-/Seed-Daten

Alle Seeds sind in der UI als **Beispiel** zu kennzeichnen. Partner, Aktionen, Beträge und Schätzfragen unten sind erfunden.

### Vorgänge
Die 6 Vorgänge aus v2.1 bleiben unverändert. Ergänze sie um folgende Felder:
- `22/4471` (Radwege Altona): `verbindlichkeit: "bezirk_empfiehlt"`, `zustaendig_text: "Bezirk empfiehlt, entscheidet: Behörde für Verkehr und Mobilitätswende"`
- `22/4103` (Stadtteilkultur): `verbindlichkeit: "land"`, `kosten_eur: 1200000`, `kosten_quelle: "Beispiel"`
- `22/3987` (Spielplätze St. Georg): `verbindlichkeit: "bezirk_entscheidet"`, `kosten_eur: 450000`, `kosten_quelle: "Beispiel – Drucksache Bezirksversammlung Hamburg-Mitte"`
- `22/4290`, `22/4188`: `verbindlichkeit: "bezirk_empfiehlt"`
- `22/4020` (Grundschule Farmsen): `verbindlichkeit: "land"`, `kosten_eur: 28000000`, `kosten_quelle: "Beispiel"`

Zusätzlich ein abgeschlossener Vorgang:
```json
{ "aktenzeichen":"21/2210", "headline":"🚲 Radweg Max-Brauer-Allee ist freigegeben", "titel_amtlich":"Umbau Radverkehrsanlage Max-Brauer-Allee", "gremium":"Bezirksversammlung Altona", "bezirk":"altona", "themen":["verkehr"], "stage":6, "verbindlichkeit":"bezirk_empfiehlt", "abgeschlossen":true, "changed":true, "change_text":"Der Radweg wurde freigegeben.", "kosten_eur":2300000, "kosten_quelle":"Beispiel", "abschluss":{"headline":"Radweg Max-Brauer-Allee ist freigegeben","start_jahr":2023,"ende_jahr":2026,"beteiligung_text":"14 Stellungnahmen · 2 Änderungen am Plan","quelle":"Beispiel"}, "gelegenheit":null }
```

### Schätzfragen
```json
[
  { "woche":"2026-W47", "frage":"Was kostet die Sanierung der drei Spielplätze in St. Georg?", "optionen":["ca. 90.000 €","ca. 450.000 €","ca. 2 Mio. €"], "richtig_index":1, "aufloesung":"Rund 450.000 €, beschlossen von der Bezirksversammlung Hamburg-Mitte.", "vergleich":"Das ist etwa so viel wie 90 neue Parkbänke.", "quelle":"Beispiel – Drucksache 22/3987", "vorgang":"22/3987", "status":"live" },
  { "woche":"2026-W46", "frage":"Wie viele Baustellen braucht Hamburg pro Jahr allein für Instandhaltung und Sanierung?", "optionen":["ca. 200","ca. 2.000","ca. 20.000"], "richtig_index":1, "aufloesung":"Rund 2.000 – von kleinen Sielreparaturen bis zu mehrjährigen Straßenprojekten.", "vergleich":"Das sind etwa 5 neue Baustellen pro Tag.", "quelle":"hamburg.de, FAQ Verkehrliche Baustellenkoordinierung", "vorgang":null, "status":"archiv" }
]
```

### Partner & Mitmach-Aktionen
```json
[
  { "partner":{"name":"Bezirksamt Hamburg-Mitte (Beispiel)","typ":"bezirksamt","bezirk":"mitte"},
    "titel":"Wie soll der neue Platz heißen?", "frage":"Am Hansaplatz entsteht eine neu gestaltete Platzfläche. Welcher Name passt?", "typ":"vorschlaege",
    "phase":"sammeln", "frist_sammeln":"2026-11-30", "frist_abstimmen":"2026-12-14",
    "zusage_text":"Wir wählen aus den 5 meistunterstützten Vorschlägen und melden uns hier mit dem Ergebnis.", "zusage_bis":"2027-01-31",
    "vorschlaege":[ {"text":"Platz der Nachbarschaft","status":"freigegeben"}, {"text":"Hansa-Treff","status":"freigegeben"}, {"text":"St.-Georg-Platz","status":"freigegeben"} ] },
  { "partner":{"name":"Stadtteilbüro Wilhelmsburg (Beispiel)","typ":"stadtteilbuero","bezirk":"mitte"},
    "titel":"Welche Bank kommt an den Kanal?", "frage":"Drei Entwürfe für neue Sitzbänke am Ernst-August-Kanal – welcher gefällt dir?", "typ":"auswahl",
    "optionen":["Entwurf A: Holzliege","Entwurf B: Rundbank um einen Baum","Entwurf C: Bank mit Tisch"],
    "phase":"abstimmen", "frist_abstimmen":"2026-12-10",
    "zusage_text":"Der meistgewählte Entwurf wird umgesetzt, sofern die Kosten im Rahmen bleiben. Wir melden uns hier.", "zusage_bis":"2027-02-28" },
  { "partner":{"name":"Hochbahn (Beispiel)","typ":"oeffentliches_unternehmen","bezirk":null},
    "titel":"Name für die neue Haltestelle", "frage":"Wie soll die neue Haltestelle heißen?", "typ":"vorschlaege",
    "phase":"abgeschlossen", "zusage_text":"Wir prüfen die Top 10 und entscheiden.", "zusage_bis":"2026-10-31",
    "ergebnis_text":"Gewählt wurde ‚Beispielname‘ (Platz 2 der Vorschläge). Begründung: eindeutige Ortsbezeichnung." }
]
```

### Förderungen (Steuergeld)
```json
[
  { "bezirk":"altona", "empfaenger":"Nachbarschaftsgarten e. V. (Beispiel)", "zweck":"Hochbeete und Werkzeug", "betrag_eur":2500, "jahr":2026, "bewilligt_von":"Bezirksversammlung Altona", "art":"sondermittel", "quelle":"Beispiel" },
  { "bezirk":"altona", "empfaenger":"Stadtteilzentrum (Beispiel)", "zweck":"Sommerferienprogramm für Kinder", "betrag_eur":14800, "jahr":2026, "bewilligt_von":"Bezirksamt Altona", "art":"zuwendung", "quelle":"Beispiel" },
  { "bezirk":"mitte", "empfaenger":"Kulturladen (Beispiel)", "zweck":"Kinderveranstaltungen", "betrag_eur":9900, "jahr":2026, "bewilligt_von":"Bezirksversammlung Hamburg-Mitte", "art":"sondermittel", "quelle":"Beispiel" },
  { "bezirk":"wandsbek", "empfaenger":"Sportverein (Beispiel)", "zweck":"Umbau Umkleideräume", "betrag_eur":12000, "jahr":2026, "bewilligt_von":"Bezirksversammlung Wandsbek", "art":"sondermittel", "quelle":"Beispiel" }
]
```

### Baustellen
```json
[
  { "bezirk":"wandsbek", "ort_text":"Hermelinweg (Farmsen-Berne)", "zweck":"Ausbau der Straße zum neuen Lehrschwimmbecken", "start":"2026-09", "ende":"2027-06", "traeger":"Bezirksamt Wandsbek", "vorgang":null },
  { "bezirk":"wandsbek", "ort_text":"Saseler Straße (Rahlstedt)", "zweck":"Radwegerneuerung", "start":"2026-10", "ende":"2027-03", "traeger":"Bezirksamt Wandsbek", "vorgang":null },
  { "bezirk":"altona", "ort_text":"Max-Brauer-Allee", "zweck":"Umbau Radverkehrsanlage", "start":"2025-03", "ende":"2026-11", "traeger":"Beispiel", "vorgang":"21/2210" }
]
```

### Anliegen-Wegweiser (Kanäle)
```json
[
  { "key":"melde_michel", "label":"Schaden melden beim Melde-Michel", "wirkung":"Die Stadt bearbeitet und beantwortet alle Meldungen; die Rückmeldung kommt direkt von dort.", "fuer":["kaputt"] },
  { "key":"stadtreinigung", "label":"Verschmutzung an die Stadtreinigung melden", "wirkung":"Die Stadtreinigung kümmert sich um die Beseitigung.", "fuer":["kaputt"] },
  { "key":"eingabe_buergerschaft", "label":"Eingabe an die Bürgerschaft", "wirkung":"Der Eingabenausschuss behandelt dein Anliegen; das Ergebnis wird dir mitgeteilt.", "fuer":["unzufrieden","idee"] },
  { "key":"eingabe_bezirk", "label":"Eingabe an die Bezirksversammlung", "wirkung":"Die Bezirksversammlung befasst sich mit deinem Anliegen.", "fuer":["idee","unzufrieden"] },
  { "key":"fragestunde", "label":"Bürgerfragestunde besuchen", "wirkung":"Du kannst deine Frage zu Beginn der Sitzung direkt stellen.", "fuer":["idee"] },
  { "key":"abgeordnete", "label":"Zuständige Abgeordnete kontaktieren", "wirkung":"Abgeordnete können dein Anliegen als Antrag oder Anfrage einbringen.", "fuer":["idee"] },
  { "key":"behoerdennummer", "label":"Frage an die Verwaltung (115 / Frag den Michel)", "wirkung":"Auskunft zu Zuständigkeiten und Dienstleistungen.", "fuer":["frage"] }
]
```

Politiker:innen, die eigenständige Gelegenheit „Eingabe an die Bürgerschaft“ und Lernpfade: wie in v2.1.

## 7. Design-Richtlinien

- **Farben:**
  - Hintergrund: warmes Papier (#F6F1E7)
  - Hauptakzent: Ziegelrot (#A32E27)
  - Prozessfortschritt: Petrol (#1B6B64)
  - Hervorhebungen: Ocker (#A8781F)
  - Dunkelmodus mit aufgehellten Varianten
  - Mitmach-Aktionen bekommen das Ocker als Erkennungsfarbe, damit sie sich sichtbar von amtlichen Verfahren (Petrol) abheben.
- **Typografie:** Fraunces für Überschriften, IBM Plex Sans für Fließtext, IBM Plex Mono für Aktenzeichen und Beträge.
- **Layout:** mobile-first, Tab-Navigation mit 5 Bereichen (Heute, Aktuell, Lernen, Politiker:innen, Mitmachen), Kartenlayout. **Textbudget:** Eine geschlossene Karte darf auf 380px Breite höchstens etwa 6 Zeilen Fließtext zeigen; der Rest steht hinter „Mehr dazu“.
- **Kennzeichnung:** Karten von Partnern tragen „Aktion von [Partner]“, amtliche Gelegenheiten „Offizielles Verfahren“.
- Sprache durchgängig Deutsch, geschlechtergerecht (Doppelpunkt).

## 8. Nicht-funktionale Anforderungen

- **Ehrlichkeit vor Gamification:** Kein UI-Element darf einen Fortschritt, eine Reaktion oder eine Wirkung suggerieren, die nicht stattgefunden hat. Das gilt besonders für Partner-Aktionen (Zusage und Ergebnis sind Pflicht) und für Beträge (nur mit Quelle).
- **Spaß ohne Punkte:** Neugier, Überraschung und sichtbare Ergebnisse statt Zähler, Serien und Ranglisten.
- **Neutralität:** keine Bevorzugung von Parteien oder Positionen. Partner-Aktionen dürfen keine Positionen zu laufenden Vorhaben bewerben.
- **Missbrauchsschutz:** Regeln aus v2.1 sowie aus 4.11 (Vorab-Moderation, begrenzte Unterstützungen, Spitzenmarkierung, Mindestzahlen). Auffälligkeiten werden transparent markiert.
- **Datensparsamkeit:** Für Lesen, Tendenz und Schätzen ist kein Konto nötig, für Vorschläge reicht ein Magic-Link. Kein Drittanbieter-Tracking, nur Hashes für den Schutz.
- **Barrierefreiheit:** Kontrast, Tastaturbedienung, ARIA-Labels; Schätzfragen und Aktionen sind auch ohne Farbe verständlich.
- **Transparenz:** Beleg-Zeile an jedem Vorgang, Quelle an jeder Schätzfrage und jedem Betrag. Die Regelseite erklärt Tendenz-Abstimmung, Gelegenheiten, Moderation der Vorschläge und Partner-Regeln.
- **Kennzeichnung:** Footer-Hinweis auf Beispieldaten.

## 9. Technischer Rahmen (Vorschlag, flexibel)

- Frontend: React (oder das für Replit idiomatische Äquivalent), responsive, PWA-fähig.
- Backend: Postgres bzw. Node/Express. Die Datenzugriffsschicht bleibt getrennt vom UI, damit später echte Quellen angebunden werden können: Zuwendungs-Datensatz aus dem Transparenzportal, Baustellen-Layer, Ratsinformationssysteme.
- Magic-Link-Login für Konto-Funktionen.
- Tendenz, Tipps und Unterstützungen serverseitig speichern; Mindestzahlen und Schwellen als Konstanten.
- Admin-Ansicht (einfaches Passwort, nur im Prototyp) mit drei Funktionen:
  - Vorschläge freigeben oder ablehnen, mit Grund
  - Schätzfragen anlegen; Veröffentlichen geht nur mit Quelle
  - Ergebnis-Text zu einer Aktion eintragen
- `Ereignis`-Tabelle für „Seit deinem letzten Besuch“; spätere Benachrichtigungen bauen darauf auf.

## 10. Definition of Done (MVP 2.1)

- [ ] „Heute“ zeigt Änderungen, die Schätzfrage der Woche, eine laufende Mitmach-Aktion und eine „Fertig geworden“-Karte. Leere Zustände sind abgefangen.
- [ ] Vorgangskarten sind kompakt (Headline, Beleg, „Was bedeutet das für dich?“, Balken). Details stehen hinter „Mehr dazu“, dort mit „Wer entscheidet?“ und belegten Kosten.
- [ ] Der Anliegen-Wegweiser führt in höchstens 3 Schritten zu einem amtlichen Kanal mit Wirkungssatz. Die App speichert keine Anliegen-Inhalte. Klicks zählen ins Dashboard.
- [ ] „Schätz mal“: einmal tippbar, Auflösung mit Quelle und Vergleich, keine Punkte und kein Ranking. Ohne Quelle kann keine Frage veröffentlicht werden.
- [ ] Mitmach-Aktionen:
  - zeigen Partner, Zusage und Frist
  - Vorschläge erst nach Freigabe sichtbar
  - Unterstützungen begrenzt, Zähler ab 10
  - abgeschlossene Aktionen zeigen das Ergebnis oder „Ergebnis steht noch aus“
- [ ] „Steuergeld“ zeigt Förderungen pro Bezirk mit Quelle und dem Hinweis, dass nicht der Gesamthaushalt gezeigt wird. „Baustellen“ zeigt Beträge nur, wenn sie belegt sind.
- [ ] Alle Regeln aus v2.1 gelten weiter:
  - Tendenz-Schutz
  - keine Kommentare zu Vorgängen
  - keine Mustertexte
  - kein XP, Level, Streak oder Badge
  - neutrale Politiker:innen-Profile
- [ ] Das Dashboard zählt nur echte Aktionen. „Schätz mal“ fließt nicht ein.
- [ ] Alles funktioniert ab ca. 380px Breite.

## 11. Rückmeldung an unser Konzept

Bitte nach dem Build zurückmelden:
- welche Punkte umgesetzt wurden
- wo abgewichen wurde
- welche Fragen offen sind, insbesondere zur Moderationsansicht und zur Datenzugriffsschicht für Förderungen und Baustellen
