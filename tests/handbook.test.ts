// Members of the Bürgerschaft from its handbook. The text mimics the PDF's tables (names and parties
// from the handbook, Stand Februar 2026); the real PDF is checked live at /api/eval/abgeordnete.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { isComplete, readHandbook, type HandbookMember } from "../packages/domains/representation/src/handbook"

const TEXT = `Biografien der Abgeordneten
OTTO, Lena SPD
Wahlkreis 8: Eppendorf – Winterhude – Hoheluft-Ost
108
Wahlkreisabgeordnete
Wahlkreis 1 Hamburg-Mitte
SPD 26,3 % Die Linke 22,3 %
Schmidt, Hansjörg SPD
Barth-
Dworzy´nski, Julia SPD
Blaschka, Stefanie CDU
Stoop, David Die Linke
Zagst, Lena Elleander GRÜNE
Wahlkreis 8 Eppendorf – Winterhude – Hoheluft-Ost
GRÜNE 26,5 % SPD 26,1 %
Otto, Lena SPD
Wiese, Dr. Götz Tobias CDU Mandat niedergelegt
Goldner, Dr. Antonia-
Katharina CDU
nachgerückt
Imhof, Sina GRÜNE
Hosemann, Marco Die Linke
Küper, Karolin Die Linke Mandat nicht
Wolter, Martin Die Linke nachgerückt
110
Über die Landeslisten (Liste) gewählte Abgeordnete
Listen-
Nachname, Vorname platz Mandatsveränderung
SPD
Tschentscher, Dr. Peter 1 Mandat ruht zurzeit
Veit, Carola 2
von Treuenfels-Frowein,
Anna 2
Kienscherf, Dirk 3
Platzbecker, Arne 7 nachgerückt
GRÜNE
Alam, Leon 4
Körner, Dr. Joachim 15. September 1947 AfD
Blaschka, Stefanie; Chuda, Lena; Domm, Linda
Mandatsveränderungen
Müller, Anna 9`

test("reads constituency MPs with party and seat changes", () => {
  const { members } = readHandbook(TEXT)
  const wk8 = members.filter((m) => m.constituencyNo === "8")
  assert.deepEqual(wk8.map((m) => [m.name, m.party, m.active]), [
    ["Lena Otto", "SPD", true],
    ["Dr. Götz Tobias Wiese", "CDU", false],
    ["Dr. Antonia-Katharina Goldner", "CDU", true],
    ["Sina Imhof", "GRÜNE", true],
    ["Marco Hosemann", "Die Linke", true],
    ["Karolin Küper", "Die Linke", false],
    ["Martin Wolter", "Die Linke", true],
  ])
  assert.equal(wk8[0]!.constituencyLabel, "8 - Eppendorf – Winterhude – Hoheluft-Ost")
  assert.equal(members.filter((m) => m.constituencyNo === "1").length, 5)
  assert.ok(members.some((m) => m.name === "Julia Barth-Dworzyński"), "accent given as a separate mark is put back")
  assert.ok(!members.some((m) => m.name === "Lena OTTO" || m.name.includes("26,3")), "biographies and vote shares are not members")
})

test("reads list MPs with list position; a resting seat is not sitting", () => {
  const { members } = readHandbook(TEXT)
  const list = members.filter((m) => m.constituencyNo === null)
  assert.deepEqual(list.map((m) => [m.name, m.party, m.listPosition, m.active]), [
    ["Dr. Peter Tschentscher", "SPD", 1, false],
    ["Carola Veit", "SPD", 2, true],
    ["Anna von Treuenfels-Frowein", "SPD", 2, true],
    ["Dirk Kienscherf", "SPD", 3, true],
    ["Arne Platzbecker", "SPD", 7, true],
    ["Leon Alam", "GRÜNE", 4, true],
  ])
  assert.deepEqual(readHandbook(TEXT).unread, [], "birth dates and photo credits after the list are not rows")
})

test("only a complete read replaces Wikipedia", () => {
  const { members } = readHandbook(TEXT)
  const c = isComplete(members)
  assert.equal(c.ok, false)
  assert.ok(c.why.some((w) => /Wahlkreis 2: 0/.test(w)))
  const full: HandbookMember[] = []
  for (let wk = 1; wk <= 17; wk++) for (let i = 0; i < 4; i++) full.push({ name: `P${wk}-${i}`, party: "SPD", constituencyNo: String(wk), constituencyLabel: null, listPosition: null, note: null, active: true })
  for (let i = 0; i < 52; i++) full.push({ name: `L${i}`, party: "CDU", constituencyNo: null, constituencyLabel: null, listPosition: i + 1, note: null, active: true })
  assert.deepEqual(isComplete(full), { ok: true, why: [] })
})

test("a vacated seat without a read successor makes the read incomplete", () => {
  const ms: HandbookMember[] = [
    { name: "A", party: "CDU", constituencyNo: "8", constituencyLabel: null, listPosition: null, note: "Mandat niedergelegt", active: false },
    { name: "B", party: "SPD", constituencyNo: "8", constituencyLabel: null, listPosition: null, note: null, active: true },
  ]
  assert.ok(isComplete(ms).why.some((w) => /Wahlkreis 8: 1 ausgeschieden, aber nur 0 nachgerückt/.test(w)))
})

test("a row that looks like a member but can't be read makes the read incomplete", () => {
  const { members, unread } = readHandbook("Wahlkreisabgeordnete\nWahlkreis 1 Mitte\nSchmidt, Hansjörg SPD\nMüller, Anna Partei XY\n")
  assert.deepEqual(unread, ["Müller, Anna Partei XY"])
  assert.ok(isComplete(members, unread).why.some((w) => /nicht gelesen: Müller, Anna/.test(w)))
})

test("a seat not accepted needs no marked successor; a seat given up does", () => {
  const base = { party: "Die Linke", constituencyNo: null, constituencyLabel: null, listPosition: 1 }
  const ok = isComplete([{ ...base, name: "A", note: "Mandat nicht", active: false }]).why
  assert.ok(!ok.some((w) => /nachgerückt/.test(w)))
  const bad = isComplete([{ ...base, name: "A", note: "Mandat niedergelegt", active: false }]).why
  assert.ok(bad.some((w) => /Liste Die Linke: 1 ausgeschieden/.test(w)))
})
