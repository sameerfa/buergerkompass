// Home overview: a few dozen items instead of the whole list.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { overviewOf } from "../apps/web/lib/overview"
import { nextVisit, VISIT_GAP_MS } from "../apps/web/lib/visit"

const item = (id: string, o: Partial<ListItem> = {}): ListItem =>
  ({ id, view: { ref: { domain: "decisions", id }, kind: { de: "", en: "" }, title: id, facts: [], sources: [] }, scope: "bezirk", ...o }) as ListItem

test("new since the last visit, newest first; running items; counts", () => {
  const items = [item("p1", { date: "2026-12-10", step: "umsetzung", topics: ["verkehr"] }), item("p2", { ongoing: true, step: "beratung" })]
  const papers = [item("a", { date: "2026-12-16", step: "gefordert", topics: ["verkehr", "verkehr"] }), item("b", { date: "2026-12-12", step: "beratung" }), item("old", { date: "2024-01-01", step: "beratung" })]
  const o = overviewOf({ items, papers, nextUp: [], stand: null }, "2026-12-11", "2026-12-17")
  assert.deepEqual(o.fresh.map((i) => i.id), ["a", "b"])
  assert.equal(o.freshCount, 2)
  assert.deepEqual(o.running.map((i) => i.id), ["p1", "p2", "b"])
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
  assert.deepEqual(nextVisit(null, "2026-12-17", t0), { seen: "2026-12-17", since: null, at: t0 })
  const v = { seen: "2026-12-17", since: "2026-12-15", at: t0 }
  assert.equal(nextVisit(v, "2026-12-17", t0 + 60_000).since, "2026-12-15")
  assert.equal(nextVisit(v, "2026-12-18", t0 + VISIT_GAP_MS - 1).since, "2026-12-15")
  assert.equal(nextVisit(v, "2026-12-18", t0 + VISIT_GAP_MS + 1).since, "2026-12-17")
  assert.equal(nextVisit({ seen: "2026-12-16", since: "2026-12-10" }, "2026-12-17", t0).since, "2026-12-16")
})
