// Votes on district papers: read from bv-hh's "Beratungsreihenfolge", shown as "Entschieden" only when the council voted.
// The card's markup follows bv-hh's own template (app/views/documents/show.html.slim, version a731750);
// the matters are real ones from Hamburg-Mitte, checked against the live pages on 21.12.2026.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { toListItem } from "../packages/domains/decisions/src/index"
import { directionOf } from "../packages/domains/decisions/src/direction"
import { dueForResult, finalOf, outcomeKind, resultLines, resultsOf, votesChanged, type Outcome } from "../packages/domains/decisions/src/outcomes"
import { readPage } from "../packages/domains/decisions/src/page"
import { eventsIn, groupPapers, leadOf, mergeVorgang, stepOfGroup } from "../packages/domains/decisions/src/vorgang"

const fx = (f: string) => readFileSync(new URL(`./fixtures/bvhh/${f}`, import.meta.url), "utf8")
const BV = "Bezirksversammlung Hamburg-Mitte"

type R = Parameters<typeof toListItem>[0]
function row(number: string, kind: string, title: string, date: string, outcomes: Outcome[] | null = null, o: Partial<R> = {}): R {
  return {
    id: `https://bv-hh.de/hamburg-mitte/documents/${number}`, number, title, kind, bezirk: "Hamburg-Mitte", excerpt: null, publishedAt: new Date(`${date}T10:00:00Z`),
    stadtteile: [], streets: [], textHash: null, short: null, about: null, forYou: null, draftVersion: 0, reviewed: false, firstSeen: new Date(),
    body: null, plain: null, sessions: [], outcomes, outcomeAt: null, bodyAt: null, ...o,
  }
}
const vote = (date: string, body: string, decision: string): Outcome => ({ date, body, decision })
const merge = (rows: R[], draft?: Parameters<typeof mergeVorgang>[3]) => {
  const groups = groupPapers(rows)
  assert.equal(groups.length, 1)
  const g = groups[0]!
  return mergeVorgang(g, g.map((r) => toListItem(r, "bezirk", { street: "", stadtteil: null })), [], draft)
}
const line = (it: ReturnType<typeof merge>) => it.view.timeline!.map((s) => [s.label.de, s.state])

test("the card gives date, committee and result; meetings without a result and other titles are ignored", () => {
  assert.deepEqual(readPage(fx("beratungsreihenfolge.html")).outcomes, [
    { date: "2026-06-25", body: BV, decision: "geändert beschlossen" },
    { date: "2026-06-16", body: "Ausschuss für Klimaschutz, Umwelt & Mobilität", decision: "an Ausschuss überwiesen" },
  ])
  // A real page whose meeting has no result, and one without the card.
  assert.deepEqual(readPage(fx("fanny-22-2258-1-1-1.html")).outcomes, [])
  assert.deepEqual(readPage(fx("kopfstein-22-2901.html")).outcomes, [])
})

test("only known wordings count", () => {
  assert.equal(outcomeKind("ungeändert beschlossen / überwiesen"), "adopted")
  assert.equal(outcomeKind("(offen)"), null)
  assert.equal(outcomeKind("constructor"), null)
})

test("23-1810: passed by the council, then answered by the office", () => {
  const motion = row("23-1810", "Antrag öffentlich", "Listen der Baumfällungen (Antrag der GRÜNE-Fraktion)", "2026-06-17", [vote("2026-06-25", BV, "geändert beschlossen")])
  const alone = merge([motion])
  assert.equal(alone.step, "entschieden")
  assert.equal(alone.date, "2026-06-25")
  assert.equal(alone.view.status!.label.de, "Entschieden: mit Änderungen beschlossen")
  assert.deepEqual(line(alone), [["Gefordert", "done"], ["Entschieden: mit Änderungen beschlossen", "now"], ["Umsetzung", "later"]])

  const answer = row("23-1810.1", "Mitteilung öffentlich", "Listen der Baumfällungen", "2026-09-17", [vote("2026-09-17", BV, "zur Kenntnis genommen")])
  const both = merge([motion, answer])
  assert.equal(both.step, "entschieden")
  assert.deepEqual(line(both), [["Gefordert", "done"], ["Entschieden: mit Änderungen beschlossen", "done"], ["Info an die Politik", "now"]])
})

test("23-1843: the committee's vote is a step, the Hauptausschuss's vote decides", () => {
  const motion = row("23-1843", "Antrag öffentlich", "Mülleimer am LOOP (Antrag der SPD-Fraktion)", "2026-06-24", [vote("2026-06-30", "Regionalausschuss Wilhelmsburg/Veddel", "ungeändert beschlossen")])
  const open = merge([motion])
  assert.equal(open.step, "beratung")
  assert.deepEqual(line(open), [["Gefordert", "done"], ["Ausschuss stimmt zu", "now"], ["Entschieden", "later"]])

  const proposal = row("23-1843.1", "Vorlage öffentlich", "Mülleimer am LOOP", "2026-07-07", [vote("2026-07-07", "Hauptausschuss", "ungeändert beschlossen")])
  const done = merge([motion, proposal])
  assert.equal(done.step, "entschieden")
  assert.deepEqual(line(done).map((s) => s[0]), ["Gefordert", "Ausschuss stimmt zu", "Vorlage vom Amt", "Entschieden: beschlossen", "Umsetzung"])
})

test("a rejection is shown as plainly, promises nothing and leaves nothing open", () => {
  const it = merge([row("23-0001", "Antrag", "X", "2026-05-01", [vote("2026-05-21", BV, "abgelehnt")], { about: { de: "a", en: "a" }, forYou: { de: "Es würde ruhiger.", en: "x" } })])
  assert.equal(it.step, "entschieden")
  assert.deepEqual(line(it), [["Gefordert", "done"], ["Entschieden: abgelehnt", "now"]])
  assert.equal(it.view.forYou, undefined)
})

test("22-4206 (Wandsbek): 'zurückgezogen / erledigt' is closed, but not called withdrawn", () => {
  const it = merge([row("22-4206", "Eingabe", "Lärmschutz Rahlstedter Straße", "2026-08-10", [vote("2026-09-02", "Regionalausschuss Rahlstedt", "zurückgezogen / erledigt")])])
  assert.equal(it.step, "entschieden")
  assert.deepEqual(line(it), [["Anliegen eingereicht", "done"], ["Erledigt oder zurückgezogen", "now"]])
})

test("a proposal that only names a motion does not decide it; referred is not decided", () => {
  const motion = row("23-0100", "Antrag", "Spielplatz", "2026-05-01", [vote("2026-05-21", BV, "überwiesen")])
  const other = row("23-0200", "Vorlage öffentlich", "Haushalt (siehe Drs. 23-0100)", "2026-06-01", [vote("2026-06-18", BV, "ungeändert beschlossen")])
  const [g] = groupPapers([motion, other])
  assert.equal(g!.length, 2)
  assert.equal(finalOf(resultsOf(g!, leadOf(g!))), null)
  assert.equal(stepOfGroup(g!), "beratung")
})

test("a text drafted before the vote no longer says where the matter stands", () => {
  const L = (de: string) => ({ de, en: de })
  const draft = { title: L("Titel"), badge: L("Gefordert"), about: L("Worum."), forYou: L("Es würde ruhiger."), next: L("Der Bezirk stimmt ab."), reviewed: false }
  const voted = [row("23-0002", "Antrag", "X", "2026-05-01", [vote("2026-05-21", BV, "beschlossen")], { outcomeAt: new Date("2026-06-10") })]
  const old = merge(voted, { ...draft, draftedAt: new Date("2026-05-02") })
  assert.equal(old.view.title, "Titel")
  assert.equal(old.view.status!.label.de, "Entschieden: beschlossen")
  assert.equal(old.view.forYou, undefined)
  assert.equal(old.view.next, undefined)
  const fresh = merge(voted, { ...draft, badge: L("Mehr Bäume beschlossen"), draftedAt: new Date("2026-06-11") })
  assert.equal(fresh.view.status!.label.de, "Mehr Bäume beschlossen")
  assert.equal(fresh.view.forYouLabel!.de, "Was sich für dich ändern soll")
})

test("'Beobachten' notices a vote, not a paper merely noted", () => {
  const motion = (o: Outcome[] | null) => [row("23-0003", "Antrag", "X", "2026-05-01", o)]
  assert.equal(eventsIn(motion(null)), 1)
  assert.equal(eventsIn(motion([vote("2026-05-21", BV, "zur Kenntnis genommen")])), 1)
  assert.equal(eventsIn(motion([vote("2026-05-21", BV, "abgelehnt")])), 2)
  assert.equal(votesChanged(null, [vote("2026-05-21", BV, "zur Kenntnis genommen")]), false)
  assert.equal(votesChanged([], [vote("2026-05-21", BV, "abgelehnt")]), true)
})

test("a page read before the meeting is read again, a question never", () => {
  const now = Date.parse("2026-12-21T04:00:00Z")
  const p = (kind: string, publishedAt: string, bodyAt: string | null, outcomes: Outcome[] | null = []) => ({ kind, publishedAt: new Date(publishedAt), bodyAt: bodyAt ? new Date(bodyAt) : null, outcomes })
  assert.equal(dueForResult(p("Antrag", "2026-12-10", "2026-12-11"), now), true)
  assert.equal(dueForResult(p("Antrag", "2026-12-10", "2026-12-20"), now), false)
  assert.equal(dueForResult(p("Antrag", "2026-08-01", "2026-12-17"), now), false)
  assert.equal(dueForResult(p("Antrag", "2026-12-10", "2026-12-19", null), now), true)
  assert.equal(dueForResult(p("Antrag", "2024-01-10", null, null), now), false)
  assert.equal(dueForResult(p("Kleine Anfrage nach § 24 BezVG", "2026-12-10", null, null), now), false)
})

// Sentences from the live bv-hh pages, read on 23.12.2026 and shortened; the expected value follows from what the page says.
test("a recommendation's direction comes from its own words", () => {
  const cases: [string, string, string, string][] = [
    ["22-2539 Eimsbüttel, Isemarkt", "mehrheitlich mit den Stimmen der GRÜNE-, SPD-, CDU-, Volt-, AfD und LINKE bei Gegenstimme der FDP-Fraktion abgelehnt", "Die Bezirksversammlung stimmt der ablehnenden Beschlussempfehlung zu.", "against"],
    ["22-2742 Eimsbüttel: the petitum is still the motion's, the rejection stands above it", "Empfehlung mehrheitlich mit den Stimmen der GRÜNE-, der SPD, der CDU, der AfD- und der FDP-Fraktion abgelehnt.\nDie Bezirksversammlung stimmt der ablehnenden Beschlussempfehlung zu.\nDer Ablehnung lag folgendes Petitum zu Grunde:", "Der Vorsitzende der Bezirksversammlung wird gebeten, sich bei der Behörde für Verkehr und Mobilitätswende (BVM) einzusetzen.", "against"],
    ["21-0868.1 Altona: only the text above says it is a no", "Der Haushalts- und Vergabeausschuss empfiehlt der Bezirksversammlung mehrheitlich gegen die Stimmen der Fraktionen von SPD und DIE LINKE, den Antrag abzulehnen.", "Die Bezirksversammlung wird um Zustimmung gebeten.", "against"],
    ["22-1776.1 Altona: only the amendment was turned down", "Der Hauptausschuss empfiehlt der Bezirksversammlung mehrheitlich mit den Stimmen der Fraktionen von GRÜNE, SPD, CDU, DIE LINKE und FDP, wie folgt zu beschließen:\nEin Mitglied sagt, seine Fraktion lehne den Ergänzungsantrag ebenfalls ab.", "Die Bezirksversammlung wird um Zustimmung gebeten.", "for"],
    ["22-1859.4 Altona: the resolution above the petitum turns the office's recommendation down", "Der Ausschuss für Kultur und Bildung empfiehlt dem Haushaltsausschuss mehrheitlich gegen die Stimmen der Fraktionen von DIE LINKE, Volt und AFD und bei Enthaltung der Fraktion GRÜNE, folgenden Beschluss zu fassen:\nDie Beschlussempfehlung 22-1859.3 (siehe Anlage) wird abgelehnt.", "Der Haushaltsausschuss wird um Zustimmung und Weiterleitung an die Bezirksversammlung gebeten.", "against"],
    ["22-1559 Altona: a list of grants, some granted, some turned down", "Einstimmige Voten:\nDer HA empfiehlt der Bezirksversammlung einstimmig, …\nVergrößerung des Rissener Wochenmarktes\n… den Zuwendungsantrag abzulehnen.", "Die Bezirksversammlung wird um Zustimmung gebeten.", "unclear"],
    ["21-1080 Eimsbüttel, office's recommendation", "Die Verwaltung empfiehlt, den Antrag abzulehnen.", "Der Antrag wird abgelehnt.", "against"],
    ["22-2763.1 Hamburg-Nord: the AfD voted no, the committee yes", "mehrheitlich, bei Ablehnung der AfD-Fraktion, mündlich folgende Beschlussempfehlung formuliert:", "Die Bezirksversammlung folgt der Beschlussempfehlung.", "for"],
    ["22-2875 Eimsbüttel", "Die Drucksache wird, bei Stimmenthaltung der AfD-Fraktion, einstimmig angenommen.", "Für die Errichtung von 2 Padelplätzen werden dem Sportverein Grün-Weiß Eimsbüttel bezirkliche investive Sondermittel bewilligt.", "for"],
    ["23-1799.1 Mitte", "Dieser hat den Antrag am 02.09.2026 mehrheitlich gegen die Stimmen der Fraktion DIE LINKE, CDU- und Volt-Fraktion abgelehnt.\nDies vorausgeschickt beschließt der Ausschuss für Verkehr und Mobilität:", "Die Bezirksversammlung wird um Bestätigung des Beschlusses gebeten.", "against"],
    ["21-3282.1 Wandsbek: voted point by point", "Dabei beschloss er die Punkte 1-6 einstimmig, die nun den untenstehenden Beschluss bilden. Der Punkt 7 wurde mehrheitlich abgelehnt, bei Fürstimmen der CDU-Fraktion und Gegenstimmen aller anderen Fraktionen.", "Der Regionalausschuss Alstertal möge beschließen:", "unclear"],
  ]
  for (const [name, sach, petitum, want] of cases) assert.equal(directionOf(sach, petitum), want, name)
  // Nothing on the page says what the committee recommended.
  assert.equal(directionOf("Der Ausschuss hat sich mit dem Antrag befasst.", "Die Bezirksversammlung folgt der Beschlussempfehlung."), "unclear")
  // An older rejection told in the background doesn't turn a written-out resolution around.
  assert.notEqual(directionOf("Die Bezirksversammlung hat den Antrag 2023 mehrheitlich abgelehnt.", "Das Bezirksamt wird gebeten, eine Bank aufzustellen."), "against")
})

// Real pages, saved unchanged from bv-hh.de on 23.12.2026. What people should see follows from the page's own text.
const PAGES = {
  // "stimmt der ablehnenden Beschlussempfehlung zu", Bezirksversammlung 17.09.2026: "beschlossen" → the motion is rejected.
  "22-2539": { file: "isemarkt-22-2539.html", kind: "Beschlussempfehlung Ausschuss", bezirk: "Eimsbüttel", title: "Zukunft des Isemarktes", date: "2026-09-16", status: "Entschieden: abgelehnt", next: false },
  // The committee recommends it "bei Ablehnung der AfD-Fraktion", Bezirksversammlung 12.11.2026: "ungeändert beschlossen" → passed.
  "22-2763.1": { file: "ehrenamtsfonds-22-2763-1.html", kind: "Beschlussempfehlung Ausschuss", bezirk: "Hamburg-Nord", title: "Reduzierte Mittel im Ehrenamtsfonds", date: "2026-11-05", status: "Entschieden: beschlossen", next: true },
  // The committee "hat den Antrag … abgelehnt", Bezirksversammlung 17.09.2026: "abgelehnt" → rejected, not turned around.
  "23-1799.1": { file: "metrobus4-23-1799-1.html", kind: "Vorlage öffentlich", bezirk: "Hamburg-Mitte", title: "Frequenz der MetroBus Linie 4", date: "2026-09-02", status: "Entschieden: abgelehnt", next: false },
}
const saved = (number: keyof typeof PAGES) => {
  const p = PAGES[number]
  return row(number, p.kind, p.title, p.date, readPage(fx(p.file), p.kind).outcomes, { bezirk: p.bezirk })
}

for (const number of Object.keys(PAGES) as (keyof typeof PAGES)[]) {
  test(`${number}: from the saved page to what people see`, () => {
    const it = merge([saved(number)])
    assert.equal(it.step, "entschieden")
    assert.equal(it.view.status!.label.de, PAGES[number].status)
    assert.equal(line(it).some(([l]) => l === "Umsetzung"), PAGES[number].next)
  })
}

test("22-2539 together with its motion 22-2058 is rejected too, also for the AI", () => {
  const rec = saved("22-2539")
  const motion = row("22-2058", "Antrag", "Zukunft des Isemarktes", "2026-04-20", [vote("2026-04-30", "Bezirksversammlung", "überwiesen"), vote("2026-09-16", "Ausschuss für Wirtschaft", "abgelehnt")], { bezirk: "Eimsbüttel" })
  const it = merge([motion, { ...rec, title: `${rec.title} (Drs. 22-2058)` }])
  assert.equal(it.step, "entschieden")
  assert.equal(it.view.status!.label.de, "Entschieden: abgelehnt")
  assert.ok(!line(it).some(([l]) => l === "Umsetzung"))
  assert.deepEqual(resultLines(rec.outcomes), ["2026-09-17 · Bezirksversammlung: abgelehnt"])
})

test("no recognisable direction: neither passed nor rejected, and nothing for the AI", () => {
  for (const decision of ["beschlossen", "geändert beschlossen", "abgelehnt"]) {
    const o: Outcome[] = [{ ...vote("2026-05-21", BV, decision), on: "unclear" }]
    const it = merge([row("23-0300", "Beschlussempfehlung Ausschuss", "X", "2026-05-01", o)])
    assert.notEqual(it.step, "entschieden")
    assert.doesNotMatch(JSON.stringify(it.view), /beschlossen"|abgelehnt/)
    assert.deepEqual(resultLines(o), [])
  }
})
