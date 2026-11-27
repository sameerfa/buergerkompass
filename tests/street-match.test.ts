// Street names in council papers → a pin. Wrong here = a pin in the wrong place, so "no pin" wins when unsure.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { BEZIRKE } from "../packages/shared-kernel/src/index"
import { bezirkOfOrtsteil, eligible, streetMatcher, type StreetPoint } from "../packages/domains/area/src/street-match"

const S: StreetPoint[] = [
  { name: "Jarrestraße", lat: 53.5889, lon: 10.0233, bezirk: "Hamburg-Nord" },
  { name: "Mühlenkamp", lat: 53.5835, lon: 10.0198, bezirk: "Hamburg-Nord" },
  { name: "Max-Brauer-Allee", lat: 53.5562, lon: 9.9393, bezirk: "Altona" },
  { name: "Große Bergstraße", lat: 53.5509, lon: 9.9368, bezirk: "Altona" },
  { name: "Am Markt", lat: 53.4889, lon: 10.2141, bezirk: "Bergedorf" },
  { name: "Am Sandtorkai", lat: 53.5437, lon: 9.9895, bezirk: "Hamburg-Mitte" },
  // Same name in two Bezirke: two different streets.
  { name: "Lindenallee", lat: 53.5701, lon: 9.9561, bezirk: "Eimsbüttel" },
  { name: "Lindenallee", lat: 53.4652, lon: 9.9850, bezirk: "Harburg" },
  // A long street listed once per Ortsteil, close together: one street.
  { name: "Bramfelder Chaussee", lat: 53.6101, lon: 10.0802, bezirk: "Wandsbek" },
  { name: "Bramfelder Chaussee", lat: 53.6189, lon: 10.0851, bezirk: "Wandsbek" },
]
const match = streetMatcher(S)

test("street names: found in plain text, abbreviations and compound names", () => {
  assert.equal(match("Neue Fahrradbügel in der Jarrestraße", "Hamburg-Nord")?.name, "Jarrestraße")
  assert.equal(match("Tempo 30 in der Jarrestr. prüfen", "Hamburg-Nord")?.name, "Jarrestraße")
  assert.equal(match("Ampel an der Max-Brauer-Allee", "Altona")?.name, "Max-Brauer-Allee")
  assert.equal(match("Sitzbänke in der Großen Bergstraße", "Altona"), null) // inflected: no guess
  assert.equal(match("Bäume am Mühlenkamp", "Hamburg-Nord")?.name, "Mühlenkamp")
})

test("street names: the first one in the text wins", () => {
  assert.equal(match("Vom Mühlenkamp bis zur Jarrestraße", "Hamburg-Nord")?.name, "Mühlenkamp")
})

test("street names: ordinary words and other Bezirke give no pin", () => {
  assert.equal(match("Wochenmarkt am Markt erweitern", "Bergedorf"), null) // "Am Markt" is too generic
  assert.ok(match("Parken am Sandtorkai", "Hamburg-Mitte"))
  assert.equal(match("Jarrestraße", "Altona"), null) // the paper is from another Bezirk
  assert.equal(match("Keine Straße genannt", "Hamburg-Nord"), null)
})

test("street names: same name in two Bezirke, and long streets", () => {
  assert.equal(match("Lindenallee sanieren", "Eimsbüttel")?.lat, 53.5701)
  assert.equal(match("Lindenallee sanieren", null), null) // can't tell which one
  const b = match("Busspur Bramfelder Chaussee", "Wandsbek")
  assert.ok(b && b.lat > 53.61 && b.lat < 53.619)
})

test("street names: eligibility and Ortsteil → Bezirk", () => {
  assert.ok(eligible("Jarrestraße"))
  assert.ok(!eligible("Ring"))
  assert.ok(!eligible("Möllers Kamp - Ernst-Henning-Straße-Parkanlagen"))
  assert.equal(bezirkOfOrtsteil("Möllers Kamp (OT 0603), Hamburg (21029)", BEZIRKE), "Bergedorf")
  assert.equal(bezirkOfOrtsteil("Jarrestraße (OT 0420), Hamburg (22303)", BEZIRKE), "Hamburg-Nord")
  assert.equal(bezirkOfOrtsteil(null, BEZIRKE), null)
})

test("street names: an empty register matches nothing and says so", () => {
  const empty = streetMatcher([])
  assert.equal(empty.size, 0)
  assert.equal(empty("Fußgängerüberweg Rennbahnstraße", "Hamburg-Mitte"), null)
  assert.ok(streetMatcher([{ name: "Rennbahnstraße", lat: 53.56, lon: 10.08, bezirk: "Hamburg-Mitte" }])("Fußgängerüberweg Rennbahnstraße", "Hamburg-Mitte"))
})
