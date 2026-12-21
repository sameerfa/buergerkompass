// Reading a Bürgerschaft paper (Drucksache) from ParlDok: header and Petitum (tests/fixtures/parliament).
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { parldokUrl, pdfText, pointsOf, readPaperText, unwrap } from "../packages/domains/parliament/src/drucksache"

const read = async (n: string) => readPaperText(await pdfText(new Uint8Array(readFileSync(`tests/fixtures/parliament/drs-${n}.pdf`))))

test("motion with sub-points: each letter is its own point, with the lead-in", async () => {
  const p = await read("23-5974")
  assert.equal(p.kind, "Antrag")
  assert.equal(p.date, "2026-11-11")
  assert.deepEqual(p.factions, ["spd", "gruene"])
  assert.deepEqual(p.points.map((x) => x.label), ["1a", "1b", "1c", "2"])
  assert.match(p.points[2]!.text, /^sich gegenüber dem Bundesverkehrsministerium .* neu terminiert wird/)
  assert.match(p.points[3]!.text, /bis zum 30\.06\.2027 zu berichten/)
  assert.match(p.reasons, /^Betr\.: Korridorsanierung/)
})

test("simple motion", async () => {
  const p = await read("23-5967")
  assert.deepEqual(p.points.map((x) => x.label), ["1", "2"])
  assert.match(p.points[0]!.text, /Waldbühne, der Avant-Garten und die Wagenburg, dauerhaft erhalten bleiben/)
  assert.match(p.petitum!, /^Der Senat wird ersucht/)
})

test("helpers", () => {
  assert.equal(unwrap("Bau-\narbeiten und Kinder-\nund Jugend"), "Bauarbeiten und Kinder-\nund Jugend")
  assert.deepEqual(pointsOf("Der Senat wird ersucht,\n1. A zu tun,\n2. zu berichten."), [
    { label: "1", text: "A zu tun," },
    { label: "2", text: "zu berichten." },
  ])
  assert.equal(parldokUrl("23/5967"), "https://www.buergerschaft-hh.de/parldok/dokument/23/art/Drucksache/num/5967")
})

test("Petitum of Senatsanträge: numbered heading, or 'Der Senat beantragt, die Bürgerschaft wolle … beschließen.'", async () => {
  const { readPaperText } = await import("../packages/domains/parliament/src/drucksache")
  const head = "BÜRGERSCHAFT DER FREIEN UND HANSESTADT HAMBURG Drucksache 23/5655\n23. Wahlperiode 02.09.26\nMitteilung des Senats an die Bürgerschaft\nBetr.: Drittes Gesetz zur Änderung des Zweitwohnungsteuergesetzes\n1. Anlass\nDie Steuer wird angepasst.\n"
  const a = readPaperText(head + "5. Petitum\nDer Senat beantragt, die Bürgerschaft wolle das aus der Anlage ersichtliche Gesetz beschließen.\nAnlage\n§ 1 …")
  assert.match(a.petitum!, /^Der Senat beantragt, die Bürgerschaft wolle das aus der Anlage ersichtliche Gesetz beschließen\./)
  assert.match(a.reasons, /Die Steuer wird angepasst\./)
  const b = readPaperText(head + "Der Senat beantragt, die Bürgerschaft wolle das aus der Anlage ersichtliche Gesetz beschließen.\nAnlage")
  assert.match(b.petitum!, /^Der Senat beantragt/)
})

test("Petitum after 'möge daher beschließen:' and, without a marker, from 'Der Senat wird ersucht'", async () => {
  const { readPaperText } = await import("../packages/domains/parliament/src/drucksache")
  const head = "BÜRGERSCHAFT DER FREIEN UND HANSESTADT HAMBURG Drucksache 23/5380\n23. Wahlperiode 16.09.26\nAntrag\nBetr.: Plan B für die Köhlbrandquerung\nDie Köhlbrandbrücke ist wichtig.\n"
  const a = readPaperText(head + "Die Bürgerschaft möge daher beschließen:\nDer Senat wird ersucht,\n1. eine Entlastungsbrücke zu prüfen;")
  assert.match(a.petitum!, /^Der Senat wird ersucht,\n1\. eine Entlastungsbrücke/)
  const b = readPaperText(head + "Der Senat wird ersucht,\n1. eine Entlastungsbrücke zu prüfen;\n2. bis zum 31. März 2027 zu berichten.")
  assert.match(b.petitum!, /^Der Senat wird ersucht,/)
  assert.match(b.reasons, /Die Köhlbrandbrücke ist wichtig\./)
})

test("the Petitum ends where the attachments start (23/4850 carried a whole annual report)", () => {
  const head = "BÜRGERSCHAFT DER FREIEN UND HANSESTADT HAMBURG Drucksache 23/4850\n23. Wahlperiode 01.07.26\nMitteilung des Senats an die Bürgerschaft\nBetr.: Geschäftsbericht 2025\nDer Bericht liegt vor.\n"
  const annual = readPaperText(
    head +
      "Der Senat beantragt, die Bürgerschaft möge\n– den Jahresabschluss feststellen,\n– den Senat entlasten.\nAnlage 1:\nGeschäftsbericht 2025\nGestaltung und Layout: Lütcke & Wulff\n1. Lagebericht\n2. Bilanz"
  )
  assert.equal(annual.petitum, "Der Senat beantragt, die Bürgerschaft möge\n– den Jahresabschluss feststellen,\n– den Senat entlasten.")
  assert.deepEqual(annual.points, [])

  // Inline mentions of the attachments are part of the request and stay.
  const plan = readPaperText(
    head +
      "Der Senat beantragt, die Bürgerschaft wolle\na) die Änderung des Flächennutzungsplans (Anlage 1)\nb) die Änderung des Landschaftsprogramms\n(Anlage 2)\nbeschließen.\nAnlage 1\n. . . Änderung des Flächennutzungsplans"
  )
  assert.match(plan.petitum!, /\(Anlage 2\)\nbeschließen\.$/)

  // A numbered heading "12. Anlagen" ends a numbered Petitum without becoming point 12.
  const motion = readPaperText(head + "Die Bürgerschaft möge beschließen:\nDer Senat wird ersucht,\n1. zu prüfen,\n2. zu berichten.\n12. Anlagen\nAnlage 1: Vereinbarung")
  assert.deepEqual(motion.points.map((p) => p.label), ["1", "2"])
})
