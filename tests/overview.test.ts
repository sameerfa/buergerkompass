// Home overview: a few dozen items instead of the whole list.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { overviewOf } from "../apps/web/lib/overview"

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
