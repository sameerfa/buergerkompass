// Faction activity on the Parteien screen: counts only, every faction treated the same.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import type { ListItem } from "../packages/shared-kernel/src/index"
import { tallyActivity, type ActivityRow } from "../packages/domains/decisions/src/activity"
import { programmeFor } from "../packages/domains/decisions/src/programmes"

const now = new Date("2026-11-20T12:00:00Z")
let n = 0
function row(kind: string, title: string, daysAgo = 10): ActivityRow {
  return { id: `p${++n}`, title, kind, excerpt: null, publishedAt: new Date(now.getTime() - daysAgo * 86400000), short: null, about: null }
}
const item = (r: ActivityRow) => ({ id: r.id }) as ListItem

test("counts motions and questions per faction; joint motions count for each", () => {
  const a = tallyActivity(
    [
      row("Antrag", "Mehr Radwege in der Osterstraße – Antrag der Fraktionen von SPD und GRÜNE"),
      row("Antrag", "Sichere Radwege am Schulweg – Antrag der CDU-Fraktion"),
      row("Kleine Anfrage", "Radverkehr an der Kreuzung – Anfrage der SPD-Fraktion"),
    ],
    item,
    now
  )
  assert.deepEqual(a.parties, ["SPD", "CDU", "Grüne"])
  const verkehr = a.topics.verkehr!
  assert.deepEqual(
    verkehr.map((p) => [p.party, p.antraege, p.anfragen]),
    [["SPD", 1, 1], ["CDU", 1, 0], ["Grüne", 1, 0]]
  )
})

test("every faction gets a row per topic, zeros included", () => {
  const a = tallyActivity(
    [row("Antrag", "Mehr Radwege – Antrag der SPD-Fraktion"), row("Antrag", "Neue Kita im Quartier – Antrag der AfD-Fraktion")],
    item,
    now
  )
  assert.deepEqual(a.topics.verkehr!.map((p) => [p.party, p.antraege]), [["SPD", 1], ["AfD", 0]])
})

test("leaves out old papers, answers, citizens' requests and papers without a named faction", () => {
  const a = tallyActivity(
    [
      row("Antrag", "Mehr Radwege – Antrag der SPD-Fraktion", 400),
      row("Antwort", "Radwege – Antwort auf die Anfrage der CDU-Fraktion"),
      row("Eingabe", "Radweg vor meiner Tür"),
      row("Antrag", "Mehr Radwege"),
    ],
    item,
    now
  )
  assert.deepEqual(a.parties, [])
  assert.equal(a.since, null)
})

test("programme links: missing ones are null, not guessed", () => {
  assert.ok(programmeFor("CDU", "Altona")?.url.startsWith("https://"))
  assert.equal(programmeFor("SPD", "Altona"), null)
  assert.equal(programmeFor("FDP", "Altona"), null)
})
