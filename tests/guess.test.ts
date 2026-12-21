// "Schätz mal" on Verstehen: money one week, politics the next; motions counted once each.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "@workspace/shared-kernel"

import { countOptions, motionsGuess, MOTIONS_MIN, pickGuess, type GrantGuess } from "../apps/web/lib/guess"
import { motionCounts, type ActivityRow } from "../packages/domains/decisions/src/activity"

const now = new Date("2026-12-21T12:00:00Z")
let n = 0
const row = (kind: string, title: string, daysAgo = 10): ActivityRow => ({
  id: `p${++n}`, title, kind, excerpt: null, publishedAt: new Date(now.getTime() - daysAgo * 86400000), short: null, about: null,
})

test("motions per topic: a joint motion counts once, questions and old papers don't", () => {
  const c = motionCounts(
    [
      row("Antrag", "Mehr Radwege in der Osterstraße – Antrag der Fraktionen von SPD und GRÜNE"),
      row("Antrag", "Sichere Radwege am Schulweg – Antrag der CDU-Fraktion"),
      row("Kleine Anfrage", "Radverkehr an der Kreuzung – Anfrage der SPD-Fraktion"),
      row("Antrag", "Tempo 30 vor der Kita – Antrag der Linken", 400),
    ],
    now
  )
  assert.equal(c.verkehr, 2)
  assert.equal(c.familie, 1) // the Schulweg motion is about families too
})

test("count answers: three different, rising, the real one rounded among them", () => {
  for (const amount of [MOTIONS_MIN, 37, 412]) {
    for (let seed = 0; seed < 3; seed++) {
      const { options, answer } = countOptions(amount, seed)
      assert.equal(new Set(options).size, 3, `${amount}/${seed}`)
      assert.deepEqual([...options].sort((a, b) => a - b), options)
      assert.equal(answer, seed % 3)
      assert.ok(options[answer]! >= amount * 0.9 && options[answer]! <= amount * 1.1)
    }
  }
})

test("a topic needs enough motions; no topic, no question", () => {
  assert.equal(motionsGuess({ verkehr: MOTIONS_MIN - 1 }, "Altona", "2026-12-21"), null)
  const g = motionsGuess({ verkehr: 40, wohnen: 3 }, "Altona", "2026-12-21")!
  assert.equal(g.topic, "verkehr")
  assert.equal(g.amount, 40)
})

test("odd weeks money, even weeks politics, the other when one is missing", () => {
  const grant = { kind: "grant", week: "2026-W51", item: {} as ListItem, amount: 5000, year: 2026, options: [], answer: 0 } satisfies GrantGuess
  const motions = motionsGuess({ verkehr: 40 }, "Altona", "2026-12-21")!
  assert.equal(pickGuess("2026-W51", grant, motions)?.kind, "grant")
  assert.equal(pickGuess("2026-W52", grant, motions)?.kind, "motions")
  assert.equal(pickGuess("2026-W52", grant, null)?.kind, "grant")
  assert.equal(pickGuess("2026-W51", null, null), null)
})
