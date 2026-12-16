// "Wohin mit meinem Anliegen?": every entry names where to go, what happens next and an official link.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { guideFor } from "../packages/domains/participation/src/guide"

test("six concerns, each with a way, an outcome and an official https link", () => {
  const g = guideFor("Wandsbek", "https://www.hamburg.de/politik-und-verwaltung/bezirke/wandsbek/bezirksversammlung-wandsbek", "https://bv-hh.de/wandsbek/calendar")
  assert.equal(g.length, 6)
  for (const i of g) {
    assert.ok(i.view.action?.url.startsWith("https://"), i.id)
    assert.ok(i.view.officialLink?.url.startsWith("https://"), i.id)
    assert.ok(i.view.facts.some((f) => /Was passiert danach|Wie lange|Wann erreichbar/.test(f.label.de)), `${i.id}: no outcome`)
    assert.ok(i.view.about?.de && i.view.about.en, i.id)
  }
  const viertel = g.find((i) => i.id === "guide:viertel")!
  assert.match(viertel.view.about!.de, /Bezirksversammlung Wandsbek/)
  assert.equal(viertel.view.action!.url, "https://bv-hh.de/wandsbek/calendar")
})

test("honest about limits: no submitting, emergencies elsewhere, no answer duty for MPs", () => {
  const g = guideFor("Altona", undefined, "https://bv-hh.de/altona/calendar")
  const text = JSON.stringify(g)
  assert.match(text, /Polizei 110, Feuerwehr 112/)
  assert.match(text, /müssen nicht antworten/)
  assert.doesNotMatch(text, /wir (schicken|senden|reichen)/i)
})
