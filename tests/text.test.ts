// Cut-off feed excerpts are shown as whole sentences.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { plausibleDate, wholeSentences } from "../packages/shared-kernel/src/index"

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

test("an excerpt that stops after an abbreviation is cut, not ended", () => {
  const t = "Der Ausschuss hat in seiner Sitzung am 09.12.2026 anlässlich des gemeinsamen Antrages der GRÜNE- und Volt-Fraktion „Kopfsteinpflaster glätten“ (Drs."
  const out = wholeSentences(t)
  assert.ok(!out.endsWith("(Drs."), out)
  assert.ok(out.endsWith("…"), out)
  assert.equal(wholeSentences("Der Bezirk prüft das. Siehe Drs. 22-2777 und Nr. 4 dazu."), "Der Bezirk prüft das. Siehe Drs. 22-2777 und Nr. 4 dazu.")
})

test("implausible dates are unknown", () => {
  const now = new Date("2026-12-14T00:00:00Z")
  assert.equal(plausibleDate("Wed, 01 Dec 0060 00:00:00 +0000", now), null)
  assert.equal(plausibleDate("not a date", now), null)
  assert.equal(plausibleDate("2030-01-01", now), null)
  assert.equal(plausibleDate("Fri, 11 Dec 2026 07:42:18 +0000", now)?.toISOString(), "2026-12-11T07:42:18.000Z")
})
