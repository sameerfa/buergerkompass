// Cut-off feed excerpts are shown as whole sentences.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { wholeSentences } from "../packages/shared-kernel/src/index"

test("cuts back to the last full sentence when the feed cut mid-word", () => {
  const raw =
    "In der Antwort auf die o. g. Anfrage bestätigt die Behörde für Inneres und Sport ausdrücklich, dass die StVO maßgeblich ist. Gleichzeitig teilt die Behörde mit, die Straßenverkehrsbehörden seien zunächst angewiesen worden, b..."
  assert.equal(wholeSentences(raw), "In der Antwort auf die o. g. Anfrage bestätigt die Behörde für Inneres und Sport ausdrücklich, dass die StVO maßgeblich ist.")
})

test("keeps complete text as it is", () => {
  assert.equal(wholeSentences("Der Radweg wird saniert."), "Der Radweg wird saniert.")
})

test("does not stop at abbreviations like o. g.", () => {
  const raw = "Bezug nehmend auf die o. g. Drucksache bittet die Fraktion um Auskunft zu den Kosten der Maßnahme und zu…"
  assert.equal(wholeSentences(raw), "Bezug nehmend auf die o. g. Drucksache bittet die Fraktion um Auskunft zu den Kosten der Maßnahme und…")
})

test("ends at a word with a clean ellipsis when there is no sentence", () => {
  assert.equal(wholeSentences("Antrag der Fraktion zur Verbesserung der Beleuchtung im Park am Weiher und Umgebu..."), "Antrag der Fraktion zur Verbesserung der Beleuchtung im Park am Weiher und…")
})
