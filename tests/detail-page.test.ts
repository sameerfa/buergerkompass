// The seven kinds of detail page and their fixed steps (docs/DESIGN.md, "Detail page"). Titles and addresses are real ones.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { viewOf, type DetailView, type ListItem, type Localized, type TimelineStep } from "@workspace/shared-kernel"

import { councilEmail, councilPage } from "../apps/web/lib/contact"
import { canStillMove, isHousekeeping, pageTypeOf } from "../apps/web/lib/page-type"
import { phaseOf } from "../apps/web/lib/phase"
import { standOf } from "../apps/web/lib/stand"
import { toListItem } from "../packages/domains/decisions/src/index"
import { readPage } from "../packages/domains/decisions/src/page"
import { mergeVorgang, stepLabelOf } from "../packages/domains/decisions/src/vorgang"

const same = (s: string): Localized => ({ de: s, en: s })
const paper = (slug: string, o: Partial<DetailView> = {}): DetailView => ({
  ref: { domain: "decisions", id: `https://bv-hh.de/hamburg-nord/documents/${slug}` }, kind: same(""), title: "x", facts: [], sources: [], ...o,
})
const step = (label: string, text?: string, state: TimelineStep["state"] = "done"): TimelineStep => ({
  label: same(label), text: text ? same(text) : undefined, state, source: state === "later" ? undefined : { domain: "decisions", id: label },
})
const keys = (v: DetailView) => standOf(v)?.steps.map((s) => (s.done ? s.key : `(${s.key})`))

test("what readers want to know decides the type, not the official paper type", () => {
  assert.equal(pageTypeOf(paper("strassenverkehrsbehoerdliche-anordnung-vom-13-11-2026-martinistrasse-93-242700")), "regel")
  assert.equal(pageTypeOf(paper("eingabe-bitte-um-einfuehrung-des-bewohnerparkens-in-der-schinkelstrasse-242696")), "anliegen")
  assert.equal(pageTypeOf(paper("buergereingabe-wiederkehrende-wasserabschaltungen-in-der-lenzsiedlung-242093")), "anliegen")
  assert.equal(pageTypeOf(paper("referenteneinladung-des-lsbg-stellungnahme-der-behoerde-242829")), "frage")
  assert.equal(pageTypeOf(paper("anfrage-der-volt-fraktion-betr-beleuchtungssituation-neue-strasse-240147", { step: "fragen" })), "frage")
  assert.equal(pageTypeOf(paper("horner-moor-besser-schuetzen-antrag-der-gruene-und-spd-fraktion-242389", { step: "gefordert" })), "entscheidung")
  assert.equal(pageTypeOf(paper("antrag-auf-zuwendung-im-rahmen-der-stadtteilkulturfoerderung-241686")), "entscheidung")
  assert.equal(pageTypeOf(paper("bericht-der-siko-19-bezvg-januar-2027-242940")), "bericht")
  assert.equal(pageTypeOf({ ...paper(""), ref: { domain: "projects", id: "bp:Barmbek-Sued2" } }), "bplan")
  assert.equal(pageTypeOf({ ...paper(""), ref: { domain: "projects", id: "vm:1" } }), "baustelle")
  assert.equal(pageTypeOf({ ...paper(""), ref: { domain: "funding", id: "g" } }), null)
})

test("'Beobachten' only while something can still happen", () => {
  const asked = paper("anfrage-x-1", { step: "fragen", timeline: [step("Frage gestellt")] })
  assert.equal(canStillMove(asked), true)
  assert.equal(canStillMove({ ...asked, timeline: [step("Frage gestellt"), step("Beantwortet")] }), false)
  assert.equal(canStillMove(paper("bericht-x-1")), false)
  assert.equal(canStillMove(paper("strassenverkehrsbehoerdliche-anordnung-x-1")), false)
})

test("a decision: fixed order, papers under their step, dates on their own", () => {
  const v = paper("antrag-x-1", {
    step: "entschieden",
    facts: [{ label: same("Wer hat's eingebracht?"), value: same("Antrag von CDU") }],
    timeline: [
      step("Gefordert", "3. Nov. 2026 · 22-2763"),
      step("Ausschuss empfiehlt", "5. Nov. 2026 · 22-2763.1"),
      step("Entschieden: beschlossen", "12. Nov. 2026 · Bezirksversammlung", "now"),
      step("Umsetzung", "Kann folgen.", "later"),
    ],
  })
  const s = standOf(v)!
  assert.deepEqual(keys(v), ["gefordert", "beraten", "entschieden", "(umgesetzt)"])
  assert.equal(s.headline?.de, "Beschlossen")
  assert.deepEqual(s.steps.slice(0, 3).map((x) => [x.entries[0]!.label.de, x.entries[0]!.date?.de]), [
    ["Antrag von CDU", "3. Nov. 2026"],
    ["Ausschuss empfiehlt", "5. Nov. 2026"],
    ["Beschlossen, Bezirksversammlung", "12. Nov. 2026"],
  ])
})

test("a skipped step is left out, never ticked", () => {
  const v = paper("antrag-x-1", { step: "entschieden", timeline: [step("Gefordert"), step("Entschieden: beschlossen")] })
  assert.deepEqual(keys(v), ["gefordert", "entschieden", "(umgesetzt)"])
})

test("undecided, rejected, and an authority's reply", () => {
  const open = paper("antrag-x-1", { step: "gefordert", timeline: [step("Gefordert", undefined, "now"), step("In Beratung", undefined, "later"), step("Entschieden", undefined, "later")] })
  assert.deepEqual(keys(open), ["gefordert", "(beraten)", "(entschieden)", "(umgesetzt)"])
  assert.equal(standOf(open)!.headline?.de, "Noch kein Ergebnis bekannt")

  const no = paper("antrag-x-1", { step: "entschieden", timeline: [step("Gefordert"), step("Entschieden: abgelehnt")] })
  assert.deepEqual(keys(no), ["gefordert", "entschieden"])
  assert.equal(standOf(no)!.headline?.de, "Abgelehnt")

  // The reply after a vote is an answer, not proof that it was done.
  const reply = paper("antrag-x-1", { step: "entschieden", timeline: [step("Gefordert"), step("Entschieden: beschlossen"), step("Stellungnahme: Polizei Hamburg")] })
  assert.deepEqual(keys(reply), ["gefordert", "entschieden", "rueckmeldung"])
  assert.equal(standOf(reply)!.headline?.de, "Beschlossen")
  // Without a known vote it says nothing about a decision.
  const early = paper("antrag-x-1", { step: "beratung", timeline: [step("Gefordert"), step("Ausschuss empfiehlt"), step("Stellungnahme: Polizei Hamburg")] })
  assert.deepEqual(keys(early), ["gefordert", "beraten", "(entschieden)", "(umgesetzt)"])
})

test("a citizens' request: submitted, discussed, answered", () => {
  assert.deepEqual(keys(paper("eingabe-x-1")), ["eingereicht", "(beraten)", "(antwort)"])
  const noted = paper("eingabe-x-1", { contacts: { council: { name: "Bezirksversammlung Hamburg-Nord", committee: "Regionalausschuss", last: "2026-12-07", calendar: "" }, reference: "" } })
  assert.deepEqual(keys(noted), ["eingereicht", "beraten", "(antwort)"])
  const answered = paper("eingabe-x-1", { timeline: [step("Info an die Politik"), step("Ausschuss empfiehlt"), step("Stellungnahme: Behörde für Verkehr und Mobilitätswende")] })
  assert.deepEqual(keys(answered), ["eingereicht", "beraten", "antwort"])
})

test("a development plan: the display counts only when one is known", () => {
  const plan = (join: string): DetailView => ({ ...paper(""), ref: { domain: "projects", id: "bp:x" }, stage: "planned", facts: [{ label: same("Kann ich mitreden?"), value: same(join) }] })
  assert.deepEqual(keys(plan("Gerade nicht. Zuletzt gab es die öffentliche Auslegung (bis 27. Nov. 2026).")), ["planung", "ausgelegt", "(gilt)"])
  assert.deepEqual(keys(plan("Gerade ist keine Beteiligung offen.")), ["planung", "(ausgelegt)", "(gilt)"])
})

test("every label the papers can get belongs to a step", () => {
  for (const t of ["antrag", "eingabe", "empfehlung", "vorlage", "antwort"] as const) assert.ok(phaseOf(stepLabelOf(t, "")), t)
  assert.ok(phaseOf(stepLabelOf("info", "X Stellungnahme der Polizei Hamburg")))
})

test("committee line-ups are in no list; places and real matters stay", () => {
  const hidden = (slug: string) => isHousekeeping({ id: "x", view: paper(slug), sub: same(""), scope: "bezirk" } as ListItem)
  for (const s of [
    "ausschuss-benennungen-antrag-der-gruene-fraktion-242733",
    "zurueckziehen-eines-ausschussmitglieds-antrag-der-cdu-fraktion-242743",
    "vorschlag-fuer-den-ausschussvorsitz-antrag-der-gruene-fraktion-242755",
    "mitteilung-die-linke-harburg-betr-ausschussbesetzungen-242495",
    "ausschussumbesetzung-mitteilung-der-spd-fraktion-242521",
    "wahl-eines-stellvertretenden-mitgliedes-im-jugendhilfeausschuss-antrag-der-gruene-fraktion-242682",
  ]) assert.equal(hidden(s), true, s)
  for (const s of [
    "benennung-des-platzes-unter-dem-weinberg-am-stintfang-in-currle-terrasse-antrag-der-spd-fraktion-242518",
    "buergereingabe-eingabe-zur-umbenennung-des-strueverweges-wegen-ns-belastung-des-strassenamensgebers-242201",
    "umbenennung-der-wiben-peter-strasse-beschlussempfehlung-des-kulturausschusses-1",
    "massnahmenplan-sportanlagen-beschlussempfehlung-des-ausschusses-bildung-kultur-und-sport-242702",
  ]) assert.equal(hidden(s), false, s)
})

test("only checked council addresses; every Bezirk has a page", () => {
  assert.equal(councilEmail("Bezirksversammlung Hamburg-Nord"), "bezirksversammlung@hamburg-nord.hamburg.de")
  assert.equal(councilEmail("Bezirksversammlung Altona"), null)
  assert.ok(councilPage("Bezirksversammlung Altona"))
})

// Real pages, saved unchanged from bv-hh.de on 23.12.2026 (tests/fixtures/bvhh): from the page to the steps people see.
type R = Parameters<typeof toListItem>[0]
const saved = (file: string, number: string, kind: string, title: string, date: string, bezirk: string): R =>
  ({
    id: `https://bv-hh.de/x/documents/${file}`, number, title, kind, bezirk, excerpt: null, publishedAt: new Date(`${date}T10:00:00Z`), stadtteile: [], streets: [],
    textHash: null, short: null, about: null, forYou: null, draftVersion: 0, reviewed: false, firstSeen: new Date(),
    outcomes: readPage(readFileSync(new URL(`./fixtures/bvhh/${file}`, import.meta.url), "utf8"), kind).outcomes,
  }) as R
const shown = (rows: R[]) => viewOf(mergeVorgang(rows, rows.map((r) => toListItem(r, "bezirk", { street: "", stadtteil: null }))))

test("real pages: passed, turned down, and a 'beschlossen' that means no", () => {
  // Bezirksversammlung 12.11.2026: "ungeändert beschlossen", the committee recommended it.
  const ossara = shown([saved("ehrenamtsfonds-22-2763-1.html", "22-2763.1", "Beschlussempfehlung Ausschuss", "Reduzierte Mittel im Ehrenamtsfonds", "2026-11-05", "Hamburg-Nord")])
  assert.equal(standOf(ossara)!.headline?.de, "Beschlossen")
  assert.deepEqual(keys(ossara), ["beraten", "entschieden", "(umgesetzt)"])
  assert.equal(ossara.date, "2026-11-12", "the last thing that happened, not the day it was published")
  // "stimmt der ablehnenden Beschlussempfehlung zu": passed, so the motion is turned down.
  const isemarkt = shown([saved("isemarkt-22-2539.html", "22-2539", "Beschlussempfehlung Ausschuss", "Zukunft des Isemarktes", "2026-09-16", "Eimsbüttel")])
  assert.equal(standOf(isemarkt)!.headline?.de, "Abgelehnt")
  assert.deepEqual(keys(isemarkt), ["beraten", "entschieden"])
  const metrobus = shown([saved("metrobus4-23-1799-1.html", "23-1799.1", "Vorlage öffentlich", "Frequenz der MetroBus Linie 4", "2026-09-02", "Hamburg-Mitte")])
  assert.equal(standOf(metrobus)!.headline?.de, "Abgelehnt")
})

test("real page: a request the committee closed is over, no reply is left open", () => {
  // Regionalausschuss Kerngebiet Wandsbek 02.09.2026: "zurückgezogen / erledigt".
  const v = shown([saved("eilbektal-22-4135.html", "22-4135", "Eingabe", "Sicherheit für Radverkehr Eilbektal", "2026-08-20", "Wandsbek")])
  assert.equal(pageTypeOf(v), "anliegen")
  assert.deepEqual(keys(v), ["eingereicht", "beraten", "abgeschlossen"])
  assert.match(standOf(v)!.steps.at(-1)!.entries[0]!.label.de, /^Erledigt oder zurückgezogen, Regionalausschuss/)
  assert.equal(canStillMove(v), false)
  // Taken up again: the reply is open again.
  const again = { ...v, timeline: [...v.timeline!, step("Wird weiter beraten")] }
  assert.deepEqual(keys(again), ["eingereicht", "beraten", "(antwort)"])
})

test("real pages: 'Beobachten' ends with a no, not with a yes", () => {
  const isemarkt = shown([saved("isemarkt-22-2539.html", "22-2539", "Beschlussempfehlung Ausschuss", "Zukunft des Isemarktes", "2026-09-16", "Eimsbüttel")])
  assert.equal(canStillMove(isemarkt), false)
  const ossara = shown([saved("ehrenamtsfonds-22-2763-1.html", "22-2763.1", "Beschlussempfehlung Ausschuss", "Reduzierte Mittel im Ehrenamtsfonds", "2026-11-05", "Hamburg-Nord")])
  assert.equal(canStillMove(ossara), true)
  // Turned down, then taken up again: it moves.
  const again = paper("antrag-x-1", { step: "beratung", timeline: [step("Gefordert"), step("Entschieden: abgelehnt"), step("Wird weiter beraten")] })
  assert.equal(canStillMove(again), true)
})

test("an unclear result claims nothing, not even that it is undecided", () => {
  const r = saved("ehrenamtsfonds-22-2763-1.html", "23-0300", "Beschlussempfehlung Ausschuss", "X", "2026-05-01", "Hamburg-Nord")
  const v = shown([{ ...r, outcomes: [{ date: "2026-05-21", body: "Bezirksversammlung", decision: "beschlossen", on: "unclear" }] }])
  const s = standOf(v)!
  assert.equal(s.headline?.de, "Noch kein Ergebnis bekannt")
  assert.equal(s.unknown, true)
  assert.deepEqual(keys(v), ["beraten", "(entschieden)", "(umgesetzt)"])
})

test("a later proposal hangs under the discussion, and never moves the matter back", () => {
  const v = paper("antrag-x-1", { step: "entschieden", timeline: [step("Gefordert"), step("Vorlage vom Amt"), step("Entschieden: beschlossen"), step("Vorlage vom Amt"), step("Stellungnahme: Polizei Hamburg")] })
  assert.deepEqual(keys(v), ["gefordert", "beraten", "entschieden", "rueckmeldung"])
})
