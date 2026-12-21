// Compass on the home screen: true directions, labels that never overlap; the figures in front of rows; deadlines.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { bearing, FACE, layout, shortPlace } from "../apps/web/lib/compass"
import { daysLeft, soonestFirst } from "../apps/web/lib/days-left"
import { leadOf } from "../apps/web/lib/lead"

const home = { lat: 53.5558, lon: 9.9436 }
const item = (o: Partial<ListItem> & { domain?: string } = {}): ListItem =>
  ({ id: "x", view: { ref: { domain: o.domain ?? "projects", id: "x" }, kind: { de: "", en: "" }, title: "x", facts: [], sources: [] }, scope: "bezirk", ...o }) as ListItem

test("north is up, east is right, further is further out", () => {
  assert.ok(Math.abs(bearing(home, { lat: 53.57, lon: 9.9436 })) < 0.5)
  assert.ok(Math.abs(bearing(home, { lat: 53.5558, lon: 9.96 }) - 90) < 0.5)
  const { dots, rings } = layout(
    [
      { id: "n", label: "N", point: { lat: 53.57, lon: 9.9436 }, distanceM: 900 },
      { id: "e", label: "E", point: { lat: 53.5558, lon: 9.95 }, distanceM: 400 },
    ],
    home
  )
  assert.equal(rings[0]!.metres, 1000)
  assert.ok(dots[0]!.y < FACE.cy && Math.abs(dots[0]!.x - FACE.cx) < 2)
  assert.ok(dots[1]!.x > FACE.cx && FACE.cy - dots[0]!.y > dots[1]!.x - FACE.cx)
})

test("labels stay on the face and never overlap, even when everything is in one direction", () => {
  const places = Array.from({ length: 8 }, (_, i) => ({ id: String(i), label: "Ottenser Hauptstr.", point: { lat: 53.5565 + i * 0.0006, lon: 9.95 + i * 0.0004 } }))
  const boxes = layout(places, home).dots.flatMap((d) => {
    if (!d.label) return []
    const w = d.label.text.length * 7
    const x = d.label.anchor === "start" ? d.label.x : d.label.anchor === "end" ? d.label.x - w : d.label.x - w / 2
    return [{ x, y: d.label.y - 8, w, h: 16 }]
  })
  assert.ok(boxes.length >= 1 && boxes.length < 8)
  boxes.forEach((a, i) => {
    assert.ok(a.x >= 0 && a.x + a.w <= FACE.w)
    for (const b of boxes.slice(i + 1)) assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y)
  })
})

test("a dot is named after the street in the title", () => {
  assert.equal(shortPlace("Wohnen und Gewerbe an der Warnholtzstraße"), "Warnholtzstr.")
  assert.equal(shortPlace("Akteneinsicht Holstenstraße 197"), "Holstenstr. 197")
  assert.equal(shortPlace("Umbau der Ottenser Hauptstraße"), "Ottenser Hauptstr.")
  assert.equal(shortPlace("Zusatzgeld für den Menck am Kemal-Altun-Platz"), "Kemal-Altun-Platz")
  assert.equal(shortPlace("Bauwagenplatz in der Gaußstraße"), "Gaußstr.")
  assert.equal(shortPlace("Straßen in Ottensen werden umgestaltet"), "Straßen in …")
  assert.equal(shortPlace("Bebauungsplan Altona-Nord 28"), "Altona-Nord 28")
  assert.equal(shortPlace("Sternbrücke: Neubau"), "Sternbrücke")
  assert.equal(shortPlace("Quartiersfonds soll im Viertel helfen"), "Quartiersfonds …")
})

test("the figure in front of a row is not repeated in the line under the title", () => {
  const today = "2026-12-21"
  assert.deepEqual(leadOf(item({ distanceM: 187, sub: { de: "Bebauungsplan Altona-Altstadt 61 · ca. 200 m", en: "" } }), "de", today), { lead: { big: "200", small: "m" }, sub: "Bebauungsplan Altona-Altstadt 61" })
  assert.deepEqual(leadOf(item({ distanceM: 1240, date: "2026-12-18", sub: { de: "ca. 1,2 km · HAMBURG WASSER", en: "" } }), "de", today, "date"), { lead: { big: "18.", small: "Dez." }, sub: "ca. 1,2 km · HAMBURG WASSER" })
  assert.deepEqual(leadOf(item({ domain: "decisions", date: "2025-12-09", sub: { de: "", en: "Motion · 9 Dec 2025" } }), "en", today), { lead: { big: "Dec", small: "2025" }, sub: "Motion" })
  assert.deepEqual(leadOf(item({ domain: "funding", sub: { de: "10.092.460 € · Kirchengemeinde", en: "" } }), "de", today), { lead: { big: "10,1", small: "Mio. €" }, sub: "Kirchengemeinde" })
  assert.deepEqual(leadOf(item({ domain: "representation", party: "Die Linke", sub: { de: "Die Linke · direkt gewählt", en: "" } }), "de", today), { lead: { big: "Linke" }, sub: "direkt gewählt" })
})

test("have a say: what ends first comes first, no known end last", () => {
  const today = "2026-12-21"
  const live = [item({ id: "jan3", date: "2027-01-03" }), item({ id: "open" }), item({ id: "over", date: "2026-12-20" }), item({ id: "dec31", date: "2026-12-31" }), item({ id: "today", date: today })]
  assert.deepEqual(soonestFirst(live, today).map((i) => i.id), ["today", "dec31", "jan3", "open", "over"])
  assert.equal(daysLeft(live[3]!, today), 10)
  assert.equal(daysLeft(live[4]!, today), 0)
  assert.equal(daysLeft(live[2]!, today), null)
})
