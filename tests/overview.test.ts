// Home overview: a few dozen items instead of the whole list.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { bauExamplesOf, bauPinsOf, overviewOf } from "../apps/web/lib/overview"
import { nextVisit, VISIT_GAP_MS } from "../apps/web/lib/visit"

const item = (id: string, o: Partial<ListItem> = {}): ListItem =>
  ({ id, view: { ref: { domain: "decisions", id }, kind: { de: "", en: "" }, title: id, facts: [], sources: [] }, scope: "bezirk", ...o }) as ListItem

test("new since the last visit, newest first; what is being discussed; counts", () => {
  const items = [item("p1", { date: "2026-12-10", step: "umsetzung", topics: ["verkehr"] }), item("p2", { ongoing: true, step: "beratung" })]
  const papers = [item("a", { date: "2026-12-16", step: "gefordert", topics: ["verkehr", "verkehr"] }), item("b", { date: "2026-12-12", step: "beratung" }), item("old", { date: "2024-01-01", step: "beratung" })]
  const o = overviewOf({ items, papers, nextUp: [], stand: null }, "2026-12-11", "2026-12-17")
  assert.deepEqual(o.fresh.map((i) => i.id), ["a", "b"])
  assert.equal(o.freshCount, 2)
  // Asked for or in consultation; p1 is being built, so not here. a and b are already in the row on top:
  // not listed twice, but still counted.
  assert.deepEqual(o.beraten.map((i) => i.id), ["p2"])
  assert.equal(o.beratenCount, 3)
  assert.equal(o.allCount, 4)
  assert.equal(o.topicCounts.verkehr, 2)
})

test("first visit: the last two weeks", () => {
  const o = overviewOf({ items: [], papers: [item("a", { date: "2026-12-05" }), item("b", { date: "2026-11-01" })], nextUp: [], stand: null }, null, "2026-12-17")
  assert.deepEqual(o.fresh.map((i) => i.id), ["a"])
})

test("nothing new: the latest items anyway, so the row never goes missing", () => {
  const papers = [item("a", { date: "2026-12-10" }), item("b", { date: "2026-09-01" }), item("future", { date: "2027-01-05" })]
  const o = overviewOf({ items: [], papers, nextUp: [], stand: null }, "2026-12-16", "2026-12-17")
  assert.equal(o.fresh.length, 0)
  assert.deepEqual(o.recent.map((i) => i.id), ["a", "b"])
  const n = overviewOf({ items: [], papers: [item("c", { date: "2026-12-17" })], nextUp: [], stand: null }, "2026-12-16", "2026-12-17")
  assert.deepEqual(n.recent, [])
})

test("last visit: same day or within a few hours keeps it, a real gap moves it on", () => {
  const t0 = Date.parse("2026-12-17T23:00:00Z")
  assert.deepEqual(nextVisit(null, "2026-12-17", t0), { seen: "2026-12-17", since: null, at: t0, count: 1 })
  const v = { seen: "2026-12-17", since: "2026-12-15", at: t0 }
  assert.equal(nextVisit(v, "2026-12-17", t0 + 60_000).since, "2026-12-15")
  assert.equal(nextVisit(v, "2026-12-18", t0 + VISIT_GAP_MS - 1).since, "2026-12-15")
  assert.equal(nextVisit(v, "2026-12-18", t0 + VISIT_GAP_MS + 1).since, "2026-12-17")
  assert.equal(nextVisit({ seen: "2026-12-16", since: "2026-12-10" }, "2026-12-17", t0).since, "2026-12-16")
})

test("politics first: construction as one line, traffic orders bundled", () => {
  const items = [
    item("bs:1", { date: "2026-12-16", step: "umsetzung", short: { de: "Fernwärme Loogestraße", en: "" } }),
    item("bp:Eppendorf 21", { date: "2026-11-21", step: "beratung" }),
    item("bs:2", { date: "2026-10-01", step: "fertig" }),
  ]
  const papers = [
    item("bv/antrag-haushalt", { date: "2026-12-17", step: "gefordert" }),
    item("bv/strassenverkehrsbehoerdliche-anordnung-wiesendamm", { date: "2026-12-15" }),
    item("bv/x", { date: "2026-12-14", step: "beratung", view: { ref: { domain: "decisions", id: "x" }, kind: { de: "", en: "" }, title: "Straßenverkehrsbehördliche Anordnung Tondernstraße", facts: [], sources: [] } }),
    item("bv/sport", { date: "2026-12-10", step: "beratung" }),
  ]
  const o = overviewOf({ items, papers, nextUp: [], stand: null }, "2026-12-11", "2026-12-17")
  assert.deepEqual(o.fresh.map((i) => i.id), ["bv/antrag-haushalt", "bs:1"])
  assert.deepEqual(o.orders.map((i) => i.id), ["bv/strassenverkehrsbehoerdliche-anordnung-wiesendamm", "bv/x"])
  assert.equal(o.freshCount, 4)
  assert.deepEqual(o.beraten.map((i) => i.id), ["bv/sport"])
  assert.equal(o.bauCount, 2)
  assert.deepEqual(o.bauExamples.map((i) => i.id), ["bs:1", "bp:Eppendorf 21"])
})

test("Baustellen examples: nearest first, one per street", () => {
  const short = (de: string) => ({ de, en: "" })
  const bau = [
    item("bs:a", { step: "umsetzung", distanceM: 900, short: short("Kellinghusenstraße: Fernwärmeleitung") }),
    item("bs:b", { step: "umsetzung", distanceM: 950, short: short("Kellinghusenstraße: Bau Fernwärmeleitung") }),
    item("bs:c", { step: "umsetzung", distanceM: 300, short: short("Loogestraße: Fernwärmeleitungen") }),
    item("bp:x", { step: "beratung", short: short("Eppendorf 21") }),
    item("bs:d", { step: "umsetzung", distanceM: 2000, short: short("Eppendorfer Marktplatz wird umgebaut") }),
  ]
  assert.deepEqual(bauExamplesOf(bau).map((i) => i.id), ["bs:c", "bs:a", "bs:d"])
})

test("home map: only the nearest placed items, plans marked", () => {
  const pt = { lat: 53.6, lon: 10 }
  const bau = [item("bs:far", { point: pt, distanceM: 900 }), item("bs:none", { distanceM: 10 }), item("bp:near", { point: pt, distanceM: 100 })]
  assert.deepEqual(bauPinsOf(bau), [{ ...pt, plan: true }, { ...pt, plan: false }])
  assert.equal(bauPinsOf(bau, 1).length, 1)
})

test("visits are counted for the one-time feedback card", () => {
  const t0 = Date.parse("2026-12-17T08:00:00Z")
  const first = nextVisit(null, "2026-12-17", t0)
  assert.equal(first.count, 1)
  assert.equal(nextVisit(first, "2026-12-17", t0 + 60_000).count, 1)
  const second = nextVisit(first, "2026-12-18", t0 + VISIT_GAP_MS * 6)
  assert.equal(second.count, 2)
  assert.equal(nextVisit({ seen: "2026-12-10", since: null }, "2026-12-17", t0).count, 2)
})
