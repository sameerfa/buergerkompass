// Baustellen page: only construction and plans, nearest first; few pins on the map.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { baustellenOf, pinsOf } from "../apps/web/lib/baustellen"

const item = (id: string, o: Partial<ListItem> = {}): ListItem =>
  ({ id, view: { ref: { domain: "projects", id }, kind: { de: "", en: "" }, title: id, facts: [], sources: [] }, scope: "bezirk", ...o }) as ListItem

test("construction sites and plans apart, nearest first; finished works and papers left out", () => {
  const items = [
    item("bs:far", { step: "umsetzung", distanceM: 3000 }),
    item("bs:near", { step: "umsetzung", distanceM: 200 }),
    item("bs:done", { step: "fertig", distanceM: 100 }),
    item("bp:plan", { step: "beratung", distanceM: 900 }),
    item("bp:inforce", { step: "entschieden", distanceM: 50 }),
  ]
  const b = baustellenOf({ items, papers: [item("bv/x", { step: "beratung" })], nextUp: [], stand: null })
  assert.deepEqual(b.works.map((i) => i.id), ["bs:near", "bs:far"])
  assert.deepEqual(b.plans.map((i) => i.id), ["bp:plan"])
})

test("map pins: only placed items, capped", () => {
  const list = [item("a", { point: { lat: 53.6, lon: 10 } }), item("b"), item("c", { point: { lat: 53.6, lon: 10 } })]
  assert.deepEqual(pinsOf(list, 1).map((i) => i.id), ["a"])
  assert.deepEqual(pinsOf(list).map((i) => i.id), ["a", "c"])
})
