// Bebauungspläne: reading the plan's page and "Kann ich mitreden?".
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { canJoin, keyOfPlan, withCanJoin } from "../apps/web/lib/plan-participation"
import { isPlanPage, planPageText } from "../packages/domains/projects/src/ingest"

test("only a plan's own page is read, not the Bezirk's list of all plans", () => {
  assert.equal(isPlanPage("https://www.hamburg.de/hamburg-nord/bauleitplanung/13459914/barmbek-nord60/"), true)
  assert.equal(isPlanPage("https://www.hamburg.de/hamburg-nord/bauleitplanung/38790/bebauungsplaene/"), false)
  assert.equal(isPlanPage(null), false)
})

test("page text: the main part, without menus and scripts", () => {
  const html = `<nav>Menü Startseite</nav><main><h1>Barmbek-Nord 60</h1><script>x=1</script><p>Planungsziele:&nbsp;Flächen für den Gemeinbedarf.</p><ul><li>4-5 Geschosse</li></ul></main><footer>Impressum</footer>`
  assert.equal(planPageText(html), "Barmbek-Nord 60\nPlanungsziele: Flächen für den Gemeinbedarf.\n4-5 Geschosse")
})

const at = (iso: string) => new Date(`${iso}T12:00:00Z`)
const h = (kind: string, o: { until?: string; hearingAt?: string; place?: string }) => ({
  kind,
  until: o.until ? at(o.until) : null,
  hearingAt: o.hearingAt ? at(o.hearingAt) : null,
  place: o.place ?? null,
  link: "https://example.org",
})

test("can I have a say: open display, meeting ahead, last one, nothing known", () => {
  const today = "2026-12-19"
  const open = canJoin([h("auslegung", { until: "2027-01-15" })], today)
  assert.match(open.answer.de, /^Ja, bis 15\. Jan/)
  assert.ok(open.action)
  const meeting = canJoin([h("plandiskussion", { hearingAt: "2027-01-08", place: "Zinnschmelze" })], today)
  assert.match(meeting.answer.de, /Plandiskussion am 8\. Jan.*Zinnschmelze/)
  const past = canJoin([h("plandiskussion", { hearingAt: "2020-02-27" })], today)
  assert.match(past.answer.de, /^Gerade nicht\. Zuletzt gab es eine öffentliche Plandiskussion/)
  assert.equal(past.action, undefined)
  assert.match(canJoin([], today).answer.de, /^Gerade ist keine Beteiligung offen/)
})

test("only plans in progress get the answer, matched by the plan's key", () => {
  const plan = { id: "bp:Barmbek-Nord 60", stage: "planned", scope: "bezirk", view: { ref: { domain: "projects", id: "bp:Barmbek-Nord 60" }, kind: { de: "", en: "" }, title: "", facts: [], sources: [] } } as unknown as ListItem
  assert.equal(keyOfPlan(plan), "barmbeknord60")
  const change = { ...plan, id: "bp:Eppendorf21(2Aend)", view: { ...plan.view, kind: { de: "Bebauungsplan · Eppendorf 21 (2. Änderung)", en: "" } } } as ListItem
  assert.equal(keyOfPlan(change), "eppendorf212aenderung")
  const known = new Map([["barmbeknord60", [h("auslegung", { until: "2027-01-15" })]]])
  const out = withCanJoin(plan, known, "2026-12-19")
  assert.equal(out.view.facts[0]!.label.de, "Kann ich mitreden?")
  assert.ok(out.view.action)
  const done = { ...plan, stage: "done" } as ListItem
  assert.equal(withCanJoin(done, known, "2026-12-19"), done)
})
