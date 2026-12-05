// Reading real "vorläufige Beschlussprotokolle" of the Bürgerschaft (sessions 29, 32, 33; tests/fixtures/parliament).
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { readProtocol, type ResultRow } from "../packages/domains/parliament/src/protocol"

const cache = new Map<string, Promise<ResultRow[]>>()
const read = (name: string) => {
  if (!cache.has(name)) cache.set(name, readProtocol(new Uint8Array(readFileSync(`tests/fixtures/parliament/${name}.pdf`))))
  return cache.get(name)!
}
const find = (rows: ResultRow[], drs: string, part?: string) =>
  rows.filter((r) => r.drucksache === drs && (part === undefined || r.part === part))

test("almost every result is understood (alert threshold 90 %)", async () => {
  for (const name of ["29-2026-09-16", "32-2026-11-11", "33-2026-11-25"]) {
    const rows = await read(name)
    const share = rows.filter((r) => r.understood).length / rows.length
    assert.ok(rows.length > 60, `${name}: ${rows.length} rows`)
    assert.ok(share >= 0.95, `${name}: ${Math.round(share * 100)} % understood`)
  }
})

test("a plain motion: who submitted it, who voted how", async () => {
  const [r] = find(await read("33-2026-11-25"), "23/5970")
  assert.equal(r!.top, "53")
  assert.equal(r!.submitter, "Antrag der AfD-Fraktion")
  assert.match(r!.title!, /^Hotelunterbringung abbauen/)
  assert.equal(r!.kind, "abgelehnt")
  // Rejected: only the AfD voted for its own motion
  assert.deepEqual([r!.yes, r!.no, r!.abstain], [["afd"], ["spd", "gruene", "cdu", "linke"], []])
})

test("votes split by Ziffer stay separate", async () => {
  const rows = find(await read("33-2026-11-25"), "23/5974")
  assert.deepEqual(rows.map((r) => r.part), ["Ziffern 1a und b sowie 2", "Ziffer 1c"])
  assert.equal(rows[0]!.unanimous, true)
  assert.deepEqual(rows[0]!.abstain, ["linke"])
  assert.deepEqual(rows[1]!.yes, ["spd", "gruene", "afd"])
})

test("a committee report: one result for the report, one for the paper it covers", async () => {
  const rows = await read("33-2026-11-25")
  const [report] = find(rows, "23/5943", "Ziffer 2")
  assert.equal(report!.kind, "angenommen")
  const [motion] = find(rows, "23/5380")
  assert.equal(motion!.report, "23/5943")
  assert.equal(motion!.kind, "abgelehnt")
  assert.deepEqual([motion!.yes, motion!.no], [["cdu", "afd"], ["spd", "gruene", "linke"]])
  assert.match(motion!.title!, /Köhlbrandquerung/)
})

test("roll call and single members are kept", async () => {
  const [r] = find(await read("29-2026-09-16"), "23/5206")
  assert.equal(r!.rollCall, true)
  assert.deepEqual(r!.yes, ["afd", "abg:Risch"])
  assert.equal(r!.understood, true)
})

test("notes, referrals and withdrawn items", async () => {
  const rows = await read("33-2026-11-25")
  const [ref] = find(rows, "23/5957")
  assert.equal(ref!.kind, "ueberwiesen")
  assert.equal(ref!.committee, "Familien-, Kinder- und Jugendausschuss")
  assert.equal(ref!.note, "(auf Antrag der SPD, GRÜNEN und Linken) (ohne Debatte)")
  const [abs] = find(rows, "23/6056")
  assert.match(abs!.note!, /Gwosdz hat an den Abstimmungen nicht teilgenommen/)
  const [back] = find(await read("29-2026-09-16"), "23/5217")
  assert.equal(back!.kind, "zurueckgenommen")
  assert.equal(back!.top, "34")
})

test("continued agenda items and nested labels", async () => {
  const rows = find(await read("33-2026-11-25"), "23/5929")
  assert.equal(rows[0]!.top, "noch 14")
  assert.equal(rows[0]!.part, "Ziffer 1 · Empf. zu Eing. 422/26")
  assert.equal(rows.at(-1)!.kind, "kenntnis")
})

test("information-only sections are left out", async () => {
  const rows = await read("33-2026-11-25")
  assert.equal(find(rows, "23/5828").length, 0) // Nachrichtlich: Subsidiaritätsprüfung
  assert.equal(find(rows, "23/5897").length, 0) // Große Anfrage eingereicht
  assert.ok(rows.every((r) => !/aktuelle stunde/i.test(r.section ?? "")))
})
