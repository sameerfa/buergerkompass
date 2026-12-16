// Upcoming meetings from bv-hh.de (calendar and meeting page, Hamburg-Nord, Dec 2026).
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { bodyKey, parseCalendar, parseMeeting } from "../packages/domains/decisions/src/meetings"

const fx = (f: string) => readFileSync(new URL(`./fixtures/decisions/${f}`, import.meta.url), "utf8")

test("calendar: meetings with date, title and place", () => {
  const c = parseCalendar(fx("calendar.html"))
  assert.equal(c.length, 4)
  const b = c.find((e) => /Barmbek/.test(e.title))!
  assert.equal(b.date, "2026-12-07")
  assert.equal(b.title, "Sitzung des Regionalausschusses Barmbek-Uhlenhorst-Hohenfelde-Dulsberg")
  assert.equal(b.place, "Wohldorfer Straße 30, 22081 Hamburg | Barmbek°Basch (Saal 1)")
  assert.equal(b.url, "https://bv-hh.de/hamburg-nord/meetings/07-12-2026-sitzung-des-regionalausschusses-barmbek-uhlenhorst-hohenfelde-dulsberg-7385")
})

test("meeting page: time, place, Drucksachen on the agenda (not dates)", () => {
  const m = parseMeeting(fx("meeting.html"))
  assert.equal(m.time, "18:00")
  assert.equal(m.place, "Barmbek°Basch (Saal 1), Wohldorfer Straße 30, 22081 Hamburg")
  assert.deepEqual(m.agenda, ["22-2661", "22-2759", "22-0593.0.8"])
})

test("committee names match across calendar and session notes", () => {
  assert.equal(bodyKey("Sitzung des Regionalausschusses Barmbek-Uhlenhorst-Hohenfelde-Dulsberg"), bodyKey("Regionalausschuss Barmbek-Uhlenhorst-Hohenfelde-Dulsberg"))
  assert.equal(bodyKey("Sitzung der Bezirksversammlung"), bodyKey("Bezirksversammlung"))
  assert.equal(bodyKey("Sitzung des Ausschusses für Klimaschutz, Umwelt und Mobilität"), bodyKey("Ausschuss für Klimaschutz, Umwelt und Mobilität"))
})
