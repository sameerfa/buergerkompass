// Funding on Steuergeld: the weekly "Schätz mal" question and the split of district grants by topic.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { guessOptions, isoWeek, roundNice, seedOf } from "../packages/domains/funding/src/guess"

test("ISO week keys, including year boundaries", () => {
  assert.equal(isoWeek("2026-11-21"), "2026-W47")
  assert.equal(isoWeek("2026-01-01"), "2026-W01")
  assert.equal(isoWeek("2027-01-01"), "2026-W53")
  assert.equal(isoWeek("2024-12-30"), "2025-W01")
})

test("round to two significant digits", () => {
  assert.equal(roundNice(12_345), 12_000)
  assert.equal(roundNice(1_876), 1_900)
  assert.equal(roundNice(987_654), 990_000)
})

test("options rise, contain the rounded real sum, and the right one moves", () => {
  const positions = new Set<number>()
  for (let s = 0; s < 9; s++) {
    const { options, answer } = guessOptions(12_345, s)
    assert.equal(options.length, 3)
    assert.ok(options[0]! < options[1]! && options[1]! < options[2]!)
    assert.equal(options[answer], 12_000)
    positions.add(answer)
  }
  assert.equal(positions.size, 3)
})

test("same week and Bezirk → same seed", () => {
  assert.equal(seedOf("2026-W47:Altona"), seedOf("2026-W47:Altona"))
  assert.notEqual(seedOf("2026-W47:Altona"), seedOf("2026-W48:Altona"))
})

test("grants by topic: biggest first, 'other' last, 'Zuwendung' alone is no topic", async () => {
  const { splitByTopic } = await import("../packages/domains/funding/src/breakdown")
  const out = splitByTopic([
    { purpose: "Zuwendung Stadtteilkultur Sommerfest", amount: 5000 },
    { purpose: "Sanierung Spielplatz", amount: 20000 },
    { purpose: "Zuwendung", amount: 900 },
    { purpose: "Kinderferienprogramm", amount: 3000 },
    { purpose: null, amount: 100 },
    { purpose: "Sportverein Umkleiden", amount: null },
  ])
  assert.deepEqual(out.map((x) => x.key), ["familie", "leben", "other"])
  assert.deepEqual(out[0], { key: "familie", sum: 23000, count: 2 })
  assert.deepEqual(out[2], { key: "other", sum: 1000, count: 2 })
})
