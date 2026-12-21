// Votes on district papers: read from bv-hh's "Beratungsreihenfolge", shown as "Entschieden" only when the council voted.
// The card's markup follows bv-hh's own template (app/views/documents/show.html.slim, version a731750);
// the matters are real ones from Hamburg-Mitte, checked against the live pages on 21.12.2026.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { toListItem } from "../packages/domains/decisions/src/index"
import { dueForResult, finalOf, outcomeKind, resultsOf, votesChanged, type Outcome } from "../packages/domains/decisions/src/outcomes"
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
