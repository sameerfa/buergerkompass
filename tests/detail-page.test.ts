// The seven kinds of detail page and their fixed steps (docs/DESIGN.md, "Detail page"). Titles and addresses are real ones.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { DetailView, ListItem, Localized, TimelineStep } from "@workspace/shared-kernel"

import { councilEmail, councilPage } from "../apps/web/lib/contact"
import { canStillMove, isHousekeeping, pageTypeOf } from "../apps/web/lib/page-type"
import { phaseOf, standOf } from "../apps/web/lib/stand"
import { stepLabelOf } from "../packages/domains/decisions/src/vorgang"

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
  assert.equal(standOf(open)!.headline?.de, "Noch nicht entschieden")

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
