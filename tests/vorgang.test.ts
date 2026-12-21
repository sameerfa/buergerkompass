// Papers of one matter become one list entry; a matching title alone never merges.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { toListItem } from "../packages/domains/decisions/src/index"
import { groupPapers, mergeVorgang, normTitle, refsOf, relatedOf, replierOf, rootOf } from "../packages/domains/decisions/src/vorgang"

type R = Parameters<typeof toListItem>[0]
let n = 0
function row(number: string, kind: string, title: string, date: string, excerpt: string | null = null, bezirk = "Hamburg-Nord"): R {
  return {
    id: `https://bv-hh.de/x/${++n}`, number, title, kind, bezirk, excerpt, publishedAt: new Date(`${date}T10:00:00Z`),
    stadtteile: ["Winterhude"], streets: [], textHash: null, short: null, about: null, forYou: null, draftVersion: 0, reviewed: false, firstSeen: new Date(),
  }
}
const ctx = { street: "Dorotheenstraße", stadtteil: "Winterhude" }
const item = (r: R) => toListItem(r, "stadtteil", ctx)

const tempo = [
  row("22-2066.1.1", "Mitteilungsvorlage vorsitzendes Mitglied", "Kurze Beine, kurzer Bremsweg: Tempo 30 im Herzen Winterhudes Stellungnahme der Polizei Hamburg", "2026-06-11"),
  row("22-2066", "Antrag", "Kurze Beine, kurzer Bremsweg: Tempo 30 im Herzen Winterhudes - Antrag von GRÜNE Fraktion", "2026-04-13"),
  row("22-2066.1", "Beschlussempfehlung Ausschuss", "Kurze Beine, kurzer Bremsweg: Tempo 30 im Herzen Winterhudes - Beschlussempfehlung des Regionalausschusses Eppendorf-Winterhude", "2026-04-21"),
  row("22-1567", "Antrag", "Kurze Beine, kurzer Bremsweg: Tempo 30 im Herzen Winterhudes - Antrag von GRÜNE Fraktion", "2025-11-10"),
]
const sonder = [
  row("22-2894", "Antrag", "Bezirkliche Sondermittel - Antrag der Die Linke-Fraktion", "2026-12-02"),
  row("22-2890", "Antrag", "Bezirkliche Sondermittel - Antrag der Volt-Fraktion", "2026-12-01"),
  row("22-2888", "Antrag", "Bezirkliche Sondermittel - Antrag der GRÜNE-Fraktion", "2026-12-01"),
]

test("number roots and references", () => {
  assert.equal(rootOf("22-2066.1.1"), "22-2066")
  assert.equal(rootOf("21-1059.01"), "21-1059")
  assert.deepEqual(refsOf("Beschlussempfehlung zu Drs. 22-2901.1 (vgl. 22-2777)"), ["22-2901", "22-2777"])
  assert.deepEqual(refsOf("am 2026-04-21 und Tel. 040-42804-1234"), [])
  assert.equal(normTitle("Sauberkeit am Grünzug - Weitere Mülleimer aufstellen - Antrag der CDU-Fraktion"), "sauberkeit am grünzug weitere mülleimer aufstellen")
})

test("the number lineage joins motion, recommendation and reply; same title alone does not", () => {
  const groups = groupPapers([...tempo, ...sonder])
  const t = groups.find((g) => g.some((r) => r.number === "22-2066"))!
  assert.deepEqual(t.map((r) => r.number), ["22-2066", "22-2066.1", "22-2066.1.1"])
  assert.ok(groups.some((g) => g.length === 1 && g[0]!.number === "22-1567"), "earlier motion stays its own entry")
  assert.equal(groups.filter((g) => g.some((r) => sonder.includes(r))).length, 3, "every Sondermittel motion stays separate")
})

test("a reply naming a paper joins it; a new motion naming one, and a collection, do not", () => {
  const a = row("22-2771", "Antrag", "E-Ladesäulen: Referierendeneinladung - Antrag der SPD-Fraktion", "2026-11-04")
  const reply = row("-2771.1.1", "Mitteilungsvorlage Bezirksamt", "Ladesäulen - Antwortdrucksache auf BV-Beschluss (Drs. Nr. 22-2771)", "2026-12-02")
  const newMotion = row("22-2950", "Antrag", "Ausbaupause für Ladesäulen (zu Drs. 22-2771) - Antrag der CDU-Fraktion", "2026-12-05")
  const list = row("22-2896", "Mitteilungsvorlage Bezirksamt", "Vergabe der Mittel der Bezirksversammlung", "2026-12-02", "Zu 22-2894, 22-2890, 22-2888 und 22-2771")
  const groups = groupPapers([a, reply, newMotion, list, ...sonder])
  assert.ok(groups.some((g) => g.length === 2 && g.includes(a) && g.includes(reply)))
  assert.ok(groups.some((g) => g.length === 1 && g[0] === newMotion))
  assert.ok(groups.some((g) => g.length === 1 && g[0] === list))
})

test("numbers repeat across Bezirke and are never joined there", () => {
  const groups = groupPapers([row("22-0100", "Antrag", "A", "2026-01-01", null, "Altona"), row("22-0100.1", "Beschlussempfehlung", "B", "2026-02-01", null, "Eimsbüttel")])
  assert.equal(groups.length, 2)
})

test("who replied, from the title", () => {
  assert.equal(replierOf("Tempo 30 Stellungnahme der Polizei Hamburg"), "Polizei Hamburg")
  assert.equal(replierOf("Umsetzung des Bebauungsplan Winterhude 20 - Stellungnahme des Bezirksamtes"), "Bezirksamt")
  assert.equal(replierOf("Mülleimer Stellungnahme des Landesbetriebes Straßen, Brücken und Gewässer"), "Landesbetrieb Straßen, Brücken und Gewässer")
  assert.equal(replierOf("Vergabe der Mittel"), null)
})

test("the merged entry keeps the motion's title and shows every paper in its timeline", () => {
  const groups = groupPapers(tempo)
  const related = relatedOf(groups)
  const g = groups.find((x) => x.length === 3)!
  const it = mergeVorgang(g, g.map(item), related.get(g))
  assert.equal(it.view.title, g[0]!.title)
  assert.equal(it.date, "2026-06-11")
  assert.equal(it.step, "beratung")
  assert.deepEqual(it.view.timeline!.map((s) => [s.label.de, s.state]), [
    ["Gefordert", "done"],
    ["Ausschuss empfiehlt", "done"],
    ["Stellungnahme: Polizei Hamburg", "now"],
  ])
  // Each step opens its own paper in the sheet, in the same order (feedback 21.12.2026).
  assert.deepEqual(it.view.timeline!.map((s) => s.source?.id), g.map((r) => r.id))
  assert.equal(it.view.status!.label.de, "Stellungnahme: Polizei Hamburg")
  assert.match(it.sub.de, /^Antrag von Grüne · Stellungnahme: Polizei Hamburg · /)
  const rel = it.view.facts.find((f) => f.label.de === "Dazu gehört auch")
  assert.match(rel!.value.de, /Früherer Antrag vom .*2025 \(22-1567\)/)
})

test("a single paper is unchanged", () => {
  const one = sonder[0]!
  assert.deepEqual(mergeVorgang([one], [item(one)]), item(one))
  // Only the step this paper documents links to it; what may follow has no document yet.
  assert.deepEqual(item(one).view.timeline!.map((s) => s.source?.id ?? null), [one.id, null, null, null])
})
