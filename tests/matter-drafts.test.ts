// Page reading, the guide's automatic checks and how a stored draft shows in the list.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { badgeOverclaims, checkMatter } from "../packages/drafts/src/checks"
import { toListItem } from "../packages/domains/decisions/src/index"
import { partiesOf } from "../packages/domains/decisions/src/kinds"
import { readPage } from "../packages/domains/decisions/src/page"
import { TESTSET } from "../packages/domains/decisions/src/draft-eval"
import { groupPapers, mergeVorgang, voteReported } from "../packages/domains/decisions/src/vorgang"

const fx = (f: string) => readFileSync(new URL(`./fixtures/bvhh/${f}`, import.meta.url), "utf8")

test("reads the police statement in full, with what the committee recorded", () => {
  const p = readPage(fx("tempo30-22-2066-1-1.html"))
  assert.match(p.text, /wird als verkehrssicher bewertet\./)
  assert.match(p.text, /montags bis freitags von 6:00 bis 19:00 Uhr/)
  assert.equal(p.plain, null)
  assert.deepEqual(p.sessions, [
    "28.09.2026 · Regionalausschuss Eppendorf-Winterhude: Die Vorlage des vorsitzenden Mitglieds der Bezirksversammlung wird zur Kenntnis genommen.",
    "31.08.2026 · Regionalausschuss Eppendorf-Winterhude: Die Drucksache des vorsitzenden Mitglieds der Bezirksversammlung wird zur Kenntnis genommen.",
  ])
  assert.doesNotMatch(p.text, /Unter derselben Nummer|Verwandte/)
})

test("keeps the paper's own plain-language summary word for word; drops footnote links", () => {
  const p = readPage(fx("kopfstein-22-2901.html"))
  assert.ok(p.plain!.startsWith("Worum geht es?\nIn Hamburg-Nord gibt es viele Straßen mit unebenem Kopfsteinpflaster."))
  assert.match(p.plain!, /Anschließend soll es auf einer geeigneten Straße erprobt werden\./)
  assert.doesNotMatch(p.plain!, /Historisches Kopfsteinpflaster prägt/)
  assert.match(p.text, /Petitum\/Beschluss:\nDer Ausschuss für Klimaschutz/)
  assert.match(p.text, /– ob bestehende Kopfsteinpflasterstraßen geglättet werden können/)
  assert.doesNotMatch(p.text, /abendblatt|\[1\]/)
})

test("reads a short reply page", () => {
  const p = readPage(fx("fanny-22-2258-1-1-1.html"))
  assert.match(p.text, /^Das Bezirksamt begrüßt/)
  assert.match(p.text, /Petitum\/Beschluss:\nUm Kenntnisnahme wird gebeten\./)
  assert.deepEqual(p.sessions, [])
})

const good = {
  title: "Tempo 30 am Schulweg Poßmoorweg",
  badge: "Polizei sieht keinen Grund für Tempo 30",
  about: "Der Antrag will Tempo 30 auf Poßmoorweg und Moorfuhrtweg. Laut Antrag ist das ein wichtiger Schulweg zur Goldbek-Schule.",
  forYou: "Vorerst ändert sich an der Geschwindigkeit nichts.",
  next: "Vorerst nichts. Tempo 30 ordnet die Polizei an, der Bezirk kann nur darum bitten.",
}

test("the guide's checks pass good texts", () => {
  assert.deepEqual(checkMatter(good, "beratung"), {})
})

test("the guide's checks catch what the guide forbids", () => {
  const bad = checkMatter(
    {
      title: "Kopfstein glätten: Rad & Fuß schützen, endlich!",
      badge: "Stellungnahme der Polizei Hamburg liegt jetzt vor.",
      about: "Die Grünen wollen laut Drs. 22-2901 glatteres Pflaster. Das ist gut. Und leise. Der Ausschuss …",
      forYou: "Ab dem 1. März 2027 fährst du auf glattem Pflaster.",
      next: "Die Bezirksversammlung stimmt ab",
    },
    "gefordert"
  )
  assert.ok(bad.title!.some((w) => /zu lang/.test(w)))
  assert.ok(bad.title!.some((w) => /Doppelpunkt/.test(w)))
  assert.ok(bad.title!.some((w) => /Wertung/.test(w)))
  assert.ok(bad.badge!.some((w) => /kein Satz/.test(w)))
  assert.ok(bad.about!.some((w) => /Abkürzung/.test(w)))
  assert.ok(bad.about!.some((w) => /Partei/.test(w)))
  assert.ok(bad.about!.some((w) => /zwei Sätze/.test(w)))
  assert.ok(bad.about!.some((w) => /abgeschnitten/.test(w)))
  assert.ok(bad.forYou!.some((w) => /Datum/.test(w)))
  assert.ok(bad.forYou!.some((w) => /Konjunktiv/.test(w)))
  assert.ok(bad.next!.some((w) => /Punkt/.test(w)))
})

test("joint motions name every faction", () => {
  assert.deepEqual(partiesOf("Kopfsteinpflaster glätten Gemeinsamer Antrag der Volt- und GRÜNE-Fraktion").sort(), ["Grüne", "Volt"])
  assert.deepEqual(partiesOf("Antrag der SPD-, CDU- und FDP-Fraktion").sort(), ["CDU", "FDP", "SPD"])
  assert.deepEqual(partiesOf("Fahrrad- und Fußverkehr stärken - Antrag der CDU-Fraktion"), ["CDU"])
})

test("a stored draft replaces title, text and badge, and is marked as AI", () => {
  type R = Parameters<typeof toListItem>[0]
  const base = { bezirk: "Hamburg-Nord", excerpt: null, stadtteile: [], streets: [], textHash: null, short: null, about: null, forYou: null, draftVersion: 0, reviewed: false, firstSeen: new Date(), body: null, plain: null, sessions: [], bodyAt: null }
  const rows: R[] = [
    { ...base, id: "a", number: "22-2066", kind: "Antrag", title: "Kurze Beine - Antrag von GRÜNE Fraktion", publishedAt: new Date("2026-04-13T10:00:00Z") },
    { ...base, id: "b", number: "22-2066.1.1", kind: "Mitteilungsvorlage vorsitzendes Mitglied", title: "Kurze Beine Stellungnahme der Polizei Hamburg", publishedAt: new Date("2026-06-11T10:00:00Z") },
  ]
  const [g] = groupPapers(rows)
  const it = mergeVorgang(g!, g!.map((r) => toListItem(r, "bezirk", { street: "", stadtteil: null })), [], {
    title: { de: good.title, en: "Speed limit on the school route" },
    badge: { de: good.badge, en: "Police see no reason" },
    about: { de: good.about, en: "x" },
    forYou: { de: good.forYou, en: "x" },
    next: { de: good.next, en: "x" },
    reviewed: false,
  })
  assert.equal(it.view.title, good.title)
  assert.equal(it.short.de, good.title)
  assert.equal(it.view.status!.label.de, good.badge)
  assert.equal(it.view.next!.de, good.next)
  assert.equal(it.view.forYouLabel?.de, "Was das für dich heißen würde")
  assert.match(it.sub.de, /^Antrag von Grüne · Polizei sieht keinen Grund für Tempo 30 · /)
  assert.equal(it.view.aiDraft, true)
  assert.ok(!it.view.facts.some((f) => f.label.de === "Neuester Stand"))
})

test("the test set has 20 matters, each a bv-hh paper, no duplicates", () => {
  assert.equal(TESTSET.length, 20)
  assert.equal(new Set(TESTSET.map((c) => c.lead)).size, 20)
  for (const c of TESTSET) assert.match(c.lead, /^https:\/\/bv-hh\.de\/hamburg-nord\/documents\/.+-\d+$/)
})

test("procedure-only badges, 'Hauptausschuss' and 'verboten' are caught", () => {
  const c = checkMatter({ ...good, badge: "Hauptausschuss folgt der Empfehlung", about: "Der Hauptausschuss hat zugestimmt. Tempo 30 ist dort verboten." }, "beratung")
  assert.ok(c.badge!.some((w) => /nur Verfahren/.test(w)))
  assert.ok(c.badge!.some((w) => /Hauptausschuss/.test(w)))
  assert.ok(c.about!.some((w) => /Hauptausschuss/.test(w)))
  assert.ok(c.about!.some((w) => /verboten/.test(w)))
  assert.deepEqual(checkMatter({ ...good, badge: "Behörde hält Tempo 30 für nicht nötig" }, "beratung"), {})
})

test("first sentence: a full stop after a number or abbreviation is no sentence end", async () => {
  const { firstSentence } = await import("../packages/drafts/src/index")
  assert.equal(firstSentence("Das Bezirksamt soll dem Ausschuss bis zum 31. März berichten. Danach entscheidet er."), "Das Bezirksamt soll dem Ausschuss bis zum 31. März berichten.")
  assert.equal(firstSentence("Es gibt z. B. Bänke an der Str. 5. Mehr nicht."), "Es gibt z. B. Bänke an der Str. 5.")
  assert.equal(firstSentence("Ein Satz ohne zweiten."), "Ein Satz ohne zweiten.")
})

test("officialese copied from the papers is caught", () => {
  const c = checkMatter({ ...good, badge: "Schulweg gilt nicht als hochfrequentiert", next: "Der in Rede stehende Abschnitt ist sicher." }, "beratung")
  assert.ok(c.badge!.some((w) => /Amtsdeutsch.*hochfrequentiert/.test(w)))
  assert.ok(c.next!.some((w) => /Amtsdeutsch.*in Rede stehende/.test(w)))
})

test("title must not repeat the badge and must say which committee", () => {
  const base = { about: "Eine Abgeordnete gibt ihren Sitz im Verkehrsausschuss ab.", forYou: null, next: null }
  const bad = checkMatter({ ...base, title: "Rückzug von Jana Richter aus dem Ausschuss", badge: "Rückzug aus Ausschuss beantragt" }, "gefordert")
  assert.ok(bad.title?.some((w) => /wiederholt das Abzeichen/.test(w)))
  const good = checkMatter({ ...base, title: "Jana Richter verlässt den Verkehrsausschuss", badge: "Neubesetzung beantragt" }, "gefordert")
  assert.equal(good.title, undefined)
})

test("nothing 'beschlossen' in the title while it is still being discussed", () => {
  const t = { title: "Förderung für Anfachen Award beschlossen", badge: "Förderantrag im Ausschuss", about: "Ein Verein bittet um Geld für einen Preis.", forYou: null, next: null }
  assert.ok(checkMatter(t, "beratung").title?.some((w) => /beschlossen/.test(w)))
  assert.equal(checkMatter(t, "entschieden").title, undefined)
})

// Real badges from the app, 30.12.2026. The first five stood there while the council's vote was still to come: their papers
// end with "Der Hauptausschuss folgt der Beschlussempfehlung." (vote on 05.01.2027) or "Die Bezirksversammlung schließt sich … an."
test("no badge says 'beschlossen' before the council has voted", () => {
  for (const b of ["Prüfauftrag beschlossen", "Prüfaufträge beschlossen", "Einsatz für Reparatur beschlossen", "Einsatz für Fördergeld beschlossen", "80.210,89 Euro bewilligt"]) {
    assert.equal(badgeOverclaims(b, { step: "beratung" }), true, b)
    assert.equal(badgeOverclaims(b, { step: "entschieden", result: "adopted" }), false, b)
  }
  for (const b of ["Ausschuss stimmt Planentwurf zu", "Beirat beschließt neue Regeln", "Niederschrift soll beschlossen werden", "Prüfung der Gefahrenstelle empfohlen", "Ausschuss lehnt frühe Zebrastreifen ab"])
    assert.equal(badgeOverclaims(b, { step: "beratung" }), false, b)
  // Turned down: "beschlossen" would say the opposite.
  assert.equal(badgeOverclaims("Auswertung beschlossen", { step: "entschieden", result: "rejected" }), true)
  assert.equal(badgeOverclaims("Auswertung abgelehnt", { step: "entschieden", result: "rejected" }), false)
  assert.ok(checkMatter({ ...good, badge: "Prüfauftrag beschlossen" }, "beratung").badge?.some((w) => /noch nicht abgestimmt/.test(w)))
})

test("a stored badge that came too early is replaced; a paper that reports the vote keeps it", () => {
  type R = Parameters<typeof toListItem>[0]
  const base = { excerpt: null, stadtteile: [], streets: [], textHash: null, short: null, about: null, forYou: null, draftVersion: 0, reviewed: false, firstSeen: new Date(), plain: null, sessions: [], bodyAt: null }
  const label = (rows: R[], badge: string, reviewed = false) => {
    const [g] = groupPapers(rows)
    const L = (de: string) => ({ de, en: "x" })
    return mergeVorgang(g!, g!.map((r) => toListItem(r, "bezirk", { street: "", stadtteil: null })), [], { title: L("Titel"), badge: L(badge), about: L("Worum."), forYou: null, next: null, reviewed }).view.status!.label.de
  }
  const barmbek: R[] = [
    { ...base, bezirk: "Hamburg-Nord", id: "a", number: "22-2883", kind: "gemeinsamer Antrag", title: "Sauberkeit am Barmbeker Bahnhof", publishedAt: new Date("2026-11-30"), body: "Der Barmbeker Bahnhof ist ein wichtiger Verkehrsknotenpunkt." },
    { ...base, bezirk: "Hamburg-Nord", id: "b", number: "22-2883.1", kind: "Beschlussempfehlung Ausschuss", title: "Sauberkeit am Barmbeker Bahnhof", publishedAt: new Date("2026-12-11"), body: "Der Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg hat sich in seiner Sitzung am 07.12.2026 mit der oben genannten Thematik befasst und einstimmig folgende Beschlussempfehlung beschlossen.\n\nPetitum/Beschluss:\nDer Hauptausschuss folgt der Beschlussempfehlung." },
  ]
  assert.equal(label(barmbek, "Prüfaufträge beschlossen"), "Ausschuss empfiehlt")
  assert.equal(label(barmbek, "Ausschuss stimmt für Prüfung"), "Ausschuss stimmt für Prüfung")
  assert.equal(label(barmbek, "Prüfaufträge beschlossen", true), "Prüfaufträge beschlossen")

  const fonds: R[] = [
    { ...base, bezirk: "Hamburg-Mitte", id: "c", number: "23-2241", kind: "Antrag öffentlich", title: "Quartiersfonds 2027", publishedAt: new Date("2026-11-30"), body: null },
    { ...base, bezirk: "Hamburg-Mitte", id: "d", number: "23-2241.1", kind: "Mitteilung öffentlich", title: "Quartiersfonds 2027", publishedAt: new Date("2026-12-10"), body: "Der Hauptausschuss hat in seiner Sitzung am 01.12.2026 den nachfolgend aufgeführten Antrag der SPD-Fraktion, der GRÜNE-Fraktion und der FDP-Gruppe Drs. Nr. 23-2241 einstimmig - bei Enthaltung der Fraktion DIE LINKE, CDU-, AfD- und Volt-Fraktion - anstelle der Bezirksversammlung zugestimmt." },
  ]
  assert.equal(label(fonds, "Förderung für Projekte beschlossen"), "Förderung für Projekte beschlossen")
  // Only sent to a committee (23-1800.2), or an old vote from the year before (22-1075): no vote on this matter.
  const reports = (body: string) => voteReported([{ ...fonds[1]!, body }])
  assert.equal(reports("Die Bezirksversammlung Altona hat in ihrer Sitzung vom 26.11.2026 anliegende Drucksache 22-2788B beschlossen."), true)
  assert.equal(reports("Die Bezirksversammlung hat in ihrer Sitzung am 25.06.2026 den Antrag der CDU-Fraktion Drs. Nr. 23-1800 einstimmig in den Cityausschuss zur Abgabe einer Beschlussempfehlung überwiesen."), false)
  assert.equal(reports("Die Bezirksversammlung hat am 30.01.2025 auf Empfehlung des Fachausschusses für Sport und Bildung die Verwaltung gebeten, zu prüfen, unter welchen Bedingungen ein Verkehrsübungsplatz realisiert werden kann."), false)
})

test("'Mehr dazu' stays short and adds something", () => {
  const t = { title: "Vorsitz im Stadtentwicklungsausschuss", badge: "Wahl vorgeschlagen", about: "Gregor Wieland soll den Ausschuss leiten.", forYou: null, next: null }
  assert.equal(checkMatter({ ...t, more: "Die Fraktion schlägt ihn vor. Gewählt wird in der nächsten Sitzung." }).more, undefined)
  assert.ok(checkMatter({ ...t, more: t.about }).more?.length)
  assert.ok(checkMatter({ ...t, more: "Satz. ".repeat(6).trim() }).more?.some((w) => /fünf Sätze/.test(w)))
})

test("Feuerwehr case (feedback 21.12.2026): no 'soll' before a decision, no own district as the place", () => {
  const old = {
    title: "Feuerwehr soll in Hamburg-Nord berichten",
    badge: "Feuerwehr wird eingeladen",
    about: "Die Feuerwehr Hamburg soll im Ausschuss über Verkehrssicherheit und Einsatzzeiten in Hamburg-Nord sprechen.",
    forYou: null,
    next: null,
  }
  const c = checkMatter(old, "beratung", "Hamburg-Nord")
  assert.ok(c.title?.some((w) => /soll/.test(w)))
  assert.ok(c.title?.some((w) => /Hamburg-Nord/.test(w)))
  assert.ok(c.about?.some((w) => /Hamburg-Nord/.test(w)))
  const better = {
    title: "Feuerwehr zu Tempo 30 und Rettungswegen hören",
    badge: "Ausschuss lädt die Feuerwehr ein",
    about: "Die Feuerwehr soll im Verkehrsausschuss erklären, was ihre Einsatzfahrten bremst. Laut Antrag sollen sichere Straßen und kurze Anfahrtszeiten zusammen geplant werden.",
    forYou: "Direkt ändert sich für dich nichts. Was die Feuerwehr berichtet, soll in spätere Entscheidungen über Tempo 30 einfließen.",
    next: null,
  }
  assert.deepEqual(checkMatter(better, "beratung", "Hamburg-Nord"), {})
  // Once decided, "soll" is right.
  assert.equal(checkMatter({ ...better, title: "Radweg Ohlsdorfer Straße soll saniert werden" }, "entschieden", "Hamburg-Nord").title, undefined)
})
