// Home overview: a few dozen items instead of the whole list.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { nearestOf, overviewOf } from "../apps/web/lib/overview"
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
})

test("at your door: open matters nearest first, papers measured to their street, finished work left out", () => {
  const home = { lat: 53.5558, lon: 9.9436 }
  const at = (lat: number) => ({ lat, lon: home.lon })
  const list = [
    item("bs:far", { step: "umsetzung", point: at(53.565), distanceM: 1000 }),
    item("bv/motion", { short: { de: "Ampel an der Königstraße", en: "" }, step: "gefordert", date: "2026-03-01", point: at(53.5603) }),
    item("bp:near", { step: "beratung", ongoing: true, point: at(53.557), distanceM: 100 }),
    item("bs:done", { step: "fertig", point: at(53.556), distanceM: 20 }),
    item("bp:inforce", { step: "entschieden", point: at(53.556), distanceM: 20 }),
    item("bv/old-answer", { step: "fragen", date: "2026-03-01", point: at(53.556) }),
    item("bv/whole-district", { short: { de: "Wie viel Wohnraum steht in Altona leer?", en: "" }, step: "gefordert", date: "2026-12-01", point: at(53.556) }),
    item("bv/no-place", { step: "beratung" }),
    item("bs:other-end-of-town", { step: "umsetzung", point: at(53.65), distanceM: 9600 }),
  ]
  const o = nearestOf(list, home, "2026-12-21")
  assert.deepEqual(o.map((i) => i.id), ["bp:near", "bv/motion", "bs:far"])
  assert.ok(Math.abs(o[1]!.distanceM! - 500) < 10)
})

test("at your door: one long street doesn't fill the list; without an address there is none", () => {
  const point = { lat: 53.557, lon: 9.9436 }
  const list = ["a", "b", "c"].map((id) => item(id, { short: { de: "Umbau Königstraße", en: "" }, step: "beratung", date: "2026-12-01", point }))
  assert.equal(nearestOf(list, { lat: 53.5558, lon: 9.9436 }, "2026-12-21").length, 2)
  assert.deepEqual(overviewOf({ items: list, papers: [], nextUp: [], stand: null }, null, "2026-12-21").nearest, [])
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

// One new answer since the last visit, so the row on top holds only that (nothing else is "already shown").
const news = item("antwort", { date: "2026-12-17", step: "fragen" })

test("being discussed: a mix of topics and steps, not just the five newest", () => {
  // Six motions on traffic in one week, then one on housing, one on climate in consultation.
  const verkehr = [16, 15, 14, 13, 12, 11].map((d) => item(`v${d}`, { date: `2026-12-${d}`, step: "gefordert", topics: ["verkehr"] }))
  const papers = [...verkehr, item("w", { date: "2026-12-05", step: "gefordert", topics: ["wohnen"] }), item("k", { date: "2026-12-01", step: "beratung", topics: ["klima"] }), news]
  const o = overviewOf({ items: [], papers, nextUp: [], stand: null }, "2026-12-16", "2026-12-17")
  assert.deepEqual(o.beraten.map((i) => i.id), ["v16", "v15", "v14", "w", "k"])
  assert.equal(o.beratenCount, 8)
})

test("being discussed: one topic only still shows both steps", () => {
  const papers = [16, 15, 14, 13, 12].map((d) => item(`g${d}`, { date: `2026-12-${d}`, step: "gefordert", topics: ["verkehr"] }))
  papers.push(item("b", { date: "2026-12-01", step: "beratung", topics: ["verkehr"] }), news)
  const o = overviewOf({ items: [], papers, nextUp: [], stand: null }, "2026-12-16", "2026-12-17")
  assert.deepEqual(o.beraten.map((i) => i.id), ["g16", "g15", "g14", "g13", "b"])
})

test("same day: the same cards make the cut whatever order the database returns", () => {
  // bv-hh publishes in batches: many papers share one timestamp, and Postgres returns ties in any order.
  const papers = Array.from({ length: 24 }, (_, n) => item(`p${String(n).padStart(2, "0")}`, { date: "2026-12-08", step: n % 2 ? "beratung" : "gefordert", topics: [n % 3 ? "geld" : "verkehr"] }))
  const a = overviewOf({ items: [], papers, nextUp: [], stand: null }, "2026-12-01", "2026-12-17")
  const b = overviewOf({ items: [], papers: [...papers].reverse(), nextUp: [], stand: null }, "2026-12-01", "2026-12-17")
  assert.deepEqual(b.fresh.map((i) => i.id), a.fresh.map((i) => i.id))
  assert.deepEqual(b.beraten.map((i) => i.id), a.beraten.map((i) => i.id))
})
