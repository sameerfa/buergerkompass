// Only a Bezirk picked, no address: nothing is "near you" and no distance is made up from the Bezirksamt.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { BEZIRKE, districtArea, isDistrictOnly } from "@workspace/shared-kernel"

import { toDetailView } from "../packages/domains/projects/src/index"

type Row = Parameters<typeof toDetailView>[0]
const site = (dist: number): Row => ({
  id: "bs:1", source: "baustelle", stage: "underway", title: "Fernwärmeleitung Kellinghusenstraße", org: null,
  startsOn: "2026-11-01", endsOn: "2027-03-31", link: null, bezirk: "Hamburg-Nord", lat: 53.59, lon: 10.0, geom: "",
  props: {}, textHash: null, short: null, about: null, forYou: null, more: null, pageAt: null, reviewed: false,
  firstSeen: new Date(), lastSeen: new Date(), goneAt: null, dist, inBezirk: true,
})
const distance = (i: ReturnType<typeof toDetailView>) => i.view.facts.find((f) => f.label.de === "Wie weit weg?")

test("with an address: distance shown, near items marked", () => {
  const i = toDetailView(site(400))
  assert.equal(i.scope, "near")
  assert.equal(i.distanceM, 400)
  assert.ok(distance(i))
  assert.match(i.sub.de, /km|m/)
})

test("only a Bezirk: no distance anywhere, the item counts for the Bezirk", () => {
  const i = toDetailView(site(Number.NaN))
  assert.equal(i.scope, "bezirk")
  assert.equal(i.distanceM, undefined)
  assert.equal(distance(i), undefined)
  assert.doesNotMatch(i.sub.de, /NaN|ca\./)
})

test("every Bezirk can be picked and lands inside Hamburg's bounds", () => {
  for (const b of BEZIRKE) {
    const a = districtArea(b)
    assert.ok(isDistrictOnly(a))
    assert.equal(a.bezirk, b)
    // the same bounds readArea() enforces on every screen request
    assert.ok(a.lat > 53.3 && a.lat < 53.8 && a.lon > 9.6 && a.lon < 10.4, b)
  }
})
