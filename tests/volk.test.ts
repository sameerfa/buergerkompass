// Volksinitiative, Volksbegehren, Volksentscheid from the Landeswahlamt's overview (Stand 13.07.2026 and
// an older copy, Stand 11.01.2024, that the city still links). Only official facts.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { initiativeDeadline, parseVolk, readRow } from "../packages/domains/participation/src/volk"

const fx = (f: string) => readFileSync(new URL(`./fixtures/participation/${f}`, import.meta.url), "utf8")

test("current procedures of July 2026: two Volksinitiativen, notified 3 and 6 July", () => {
  const o = parseVolk(fx("volk-2026-07.txt"))
  assert.equal(o.stand, "2026-07-13")
  assert.deepEqual(o.current.map((p) => [p.no, p.title, p.stage, p.initiativeFrom]), [
    [70, "Demokratie schützen – faire Volksabstimmungen", "initiative", "2026-07-06"],
    [69, "Demokratie stärken – Vetorecht ausbauen", "initiative", "2026-07-03"],
  ])
  assert.match(o.current[1]!.remark!, /^Die Volksinitiative „Demokratie stärken – Vetorecht ausbauen“ wurde am 3\. Juli 2026 bei der Senatskanzlei angezeigt\.$/)
})

test("the older copy: stages from the date columns", () => {
  const o = parseVolk(fx("volk-2024-01.txt"))
  assert.equal(o.stand, "2024-01-11")
  const g9 = o.current.find((p) => p.no === 65)!
  assert.equal(g9.stage, "initiative")
  assert.equal(g9.initiativeFrom, "2023-06-23")
  assert.equal(g9.initiativeTo, "2023-12-15")
  assert.equal(o.current.find((p) => p.no === 63)!.initiativeTo, "2023-03-13")
  assert.ok(!o.current.some((p) => p.no === 60), "finished procedures are not current")
})

test("a Volksentscheid row: all three columns", () => {
  const r = readRow(68, " „Hamburger Zukunftsentscheid“ 01.01.24 –\n31.01.24\n28.09.24 -\n18.10.24 12.10.2025\nDer Senat hat am 4. November 2025 festgestellt …")!
  assert.equal(r.stage, "entscheid")
  assert.equal(r.begehrenFrom, "2024-09-28")
  assert.equal(r.begehrenTo, "2024-10-18")
  assert.equal(r.entscheidOn, "2025-10-12")
})

test("deadline: six months after the notice (§ 3 Abs. 3 VAbstG)", () => {
  assert.equal(initiativeDeadline("2026-07-03"), "2027-01-03")
  assert.equal(initiativeDeadline("2026-07-06"), "2027-01-06")
  assert.throws(() => parseVolk("Fehler"), /Stand/)
})

test("card: open until the legal deadline, lists from the initiators, no figures", async () => {
  const { volkItem } = await import("../packages/domains/participation/src/index")
  const row = { no: 69, title: "Demokratie stärken – Vetorecht ausbauen", stage: "initiative", initiativeFrom: "2026-07-03", initiativeTo: null, begehrenFrom: null, begehrenTo: null, entscheidOn: null, remark: "Die Volksinitiative … angezeigt.", stand: "2026-07-13", source: "https://example.org/x.pdf", lastSeen: new Date("2026-12-16") }
  const i = volkItem(row, new Date("2026-12-16T12:00:00Z"))
  assert.equal(i.ongoing, true)
  assert.match(i.view.status!.label.de, /längstens bis 3\. Jan/)
  assert.equal(i.view.action?.url, "https://www.vetorecht.de/vetorecht-in-hamburg/")
  assert.doesNotMatch(JSON.stringify(i), /\d\.\d{3} Unterschriften gesammelt/)
  // "Worum geht's?" is the cause, marked as the initiators' view; how a Volksinitiative works moves to the details.
  assert.match(i.view.about!.de, /Einspruch.*So beschreiben es die Initiatoren\./s)
  assert.ok(i.view.facts.some((f) => f.label.de === "Was ist das?" && /erste Stufe/.test(f.value.de)))
  const later = volkItem(row, new Date("2027-01-10T12:00:00Z"))
  assert.equal(later.ongoing, false)
  assert.equal(later.view.action, undefined)
})
