// Regression tests for the parts that read outside formats. If a source changes shape, these fail first.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"
import * as XLSX from "xlsx"

import { parseAddress } from "../packages/domains/area/src/index"
import { parseSalary, estimate } from "../packages/domains/budget/src/index"
import { parseFeed } from "../packages/domains/decisions/src/ingest"
import { glossaryKind } from "../packages/domains/decisions/src/kinds"
import { isPublicRecipient, parseGrants } from "../packages/domains/funding/src/ingest"
import { deDate, planName } from "../packages/domains/projects/src/ingest"
import { constituencyNo, fractionName, parseMemberTable } from "../packages/domains/representation/src/ingest"
import { formatDistance } from "../packages/shared-kernel/src/index"

test("address input → street + number", () => {
  assert.deepEqual(parseAddress("Musterweg 1"), { street: "Musterweg", number: "24" })
  assert.deepEqual(parseAddress("Eiffestraße 60 a"), { street: "Eiffestraße", number: "60a" })
  assert.deepEqual(parseAddress("Max-Brauer-Allee, 100"), { street: "Max-Brauer-Allee", number: "100" })
  assert.equal(parseAddress("Musterweg"), null)
})

test("bv-hh RSS item (format of app/views/feeds/show.rss.builder)", () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>
    <item><title>23-1344 — Sitzbänke für die westliche Carl-Petersen-Straße</title>
    <link>https://bv-hh.de/hamburg-mitte/documents/123</link><guid isPermaLink="true">https://bv-hh.de/hamburg-mitte/documents/123</guid>
    <pubDate>Tue, 20 Jan 2026 10:00:00 +0100</pubDate><description>Hamburg-Mitte · Im westlichen Teil sollen Bänke stehen.</description>
    <category>Antrag</category></item></channel></rss>`
  const [p] = parseFeed(xml)
  assert.equal(p?.number, "23-1344")
  assert.equal(p?.title, "Sitzbänke für die westliche Carl-Petersen-Straße")
  assert.equal(p?.bezirk, "Hamburg-Mitte")
  assert.equal(p?.excerpt, "Im westlichen Teil sollen Bänke stehen.")
  assert.equal(p?.kind, "Antrag")
  assert.equal(p?.id, "https://bv-hh.de/hamburg-mitte/documents/123")
})

test("grants: latest decision per INEZ wins, recoveries drop out", () => {
  const rows = [
    ["INEZ-Nummer", "Bescheiddatum", "Bescheidart", "Zuwendungsempfänger", "Behörde", "Zuwendungszweck", "Zuwendungssumme"],
    ["A1", "01.02.2025", "Zuwendungsbescheid", "Kulturladen e.V.", "Bezirksamt Hamburg-Mitte", "Kulturarbeit", 1000],
    ["A1", "01.06.2025", "Änderungsbescheid", "Kulturladen e.V.", "Bezirksamt Hamburg-Mitte", "Kulturarbeit", 1500],
    ["B2", "01.02.2025", "Zuwendungsbescheid", "Max Mustermann", "Behörde für Kultur und Medien", "Stipendium", 500],
    ["B2", "01.09.2025", "Rückforderungsbescheid", "Max Mustermann", "Behörde für Kultur und Medien", "Stipendium", 500],
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), "Daten")
  const buf = XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer
  const out = parseGrants(buf)
  assert.equal(out.length, 1)
  assert.equal(out[0]?.amount, 1500)
  assert.equal(out[0]?.decidedOn, "2025-06-01")
  assert.equal(isPublicRecipient("Max Mustermann"), false)
  assert.equal(isPublicRecipient("Stadtteilinitiative Hamm e.V."), true)
})

test("source field helpers", () => {
  assert.equal(deDate("31.12.2026"), "2026-12-31")
  assert.equal(planName("Barmbek-Nord44"), "Barmbek-Nord 44")
  assert.equal(planName("Marienthal37-Eilbek16"), "Marienthal 37 / Eilbek 16")
  assert.equal(planName("Blankenese20(1Aend)"), "Blankenese 20 (1. Änderung)")
  assert.equal(planName("Othmarschen19-Ottensen51(1Aend)"), "Othmarschen 19 / Ottensen 51 (1. Änderung)")
  assert.equal(planName("Barmbek-Nord45(Aufhebung)"), "Barmbek-Nord 45 (Aufhebung)")
  assert.equal(fractionName("SPD (Hamburg 2025 - 2029)"), "SPD")
  assert.equal(constituencyNo("1 - Hamburg-Mitte (Bürgerschaftswahl Hamburg 2025)"), "1")
})

test("salary input and tax estimate match the prototype (45k → 869 € for schools)", () => {
  assert.equal(parseSalary("45.000,50"), 45000)
  assert.equal(Math.round(estimate(45000).byArea.find((a) => a.key === "schule")!.amount), 869)
})

test("distance labels", () => {
  assert.equal(formatDistance(430).de, "ca. 400 m")
  assert.equal(formatDistance(954).de, "ca. 1 km")
  assert.equal(formatDistance(1234).en, "approx. 1.2 km")
})

test("Wikipedia member table: columns by header, hidden sort keys, rowspans", () => {
  const head = `<tr><th>Bild</th><th>Name</th><th>Fraktion</th><th>Listenplatz</th><th>Personenstimmen</th><th>Wahlkreis</th><th>Wahlkreisstimmen</th><th>Anmerkungen</th></tr>`
  const row = (name: string, party: string, list: string, wk: string) =>
    `<tr><td></td><td><span style="display:none">${name.split(" ").reverse().join(", ")}</span><a href="/wiki/${name.replace(/ /g, "_")}">${name}</a></td><td>${party}</td><td>${list}</td><td></td><td>${wk}</td><td></td><td></td></tr>`
  const colspanRow = `<tr><td></td><td><a href="/wiki/Hansj%C3%B6rg_Schmidt">Hansjörg Schmidt</a></td><td>SPD</td><td colspan="2">−</td><td>1 Hamburg-Mitte</td><td>27.917</td><td></td></tr>`
  const rows = [row("Julia Barth-Dworzynski", "SPD", "−", '<a href="/wiki/Wahlkreis_Hamburg-Mitte">1 Hamburg-Mitte</a>'), row("Lena Zagst", "Grüne", "09", "1 Hamburg-Mitte<sup class=\"reference\">[3]</sup>")]
  rows.push(colspanRow)
  for (let i = 0; i < 118; i++) rows.push(row(`Person ${i}`, "CDU", String(i + 1), "−"))
  const out = parseMemberTable(`<table class="wikitable">${head}${rows.join("")}</table>`)
  assert.equal(out.length, 121)
  assert.deepEqual(out[0], {
    name: "Julia Barth-Dworzynski",
    party: "SPD",
    listPosition: null,
    constituencyNo: "1",
    constituencyLabel: "1 - Hamburg-Mitte",
    articleUrl: "https://de.wikipedia.org/wiki/Julia_Barth-Dworzynski",
  })
  assert.equal(out[1]?.party, "GRÜNE")
  assert.equal(out[1]?.listPosition, 9)
  assert.equal(out[2]?.name, "Hansjörg Schmidt")
  assert.equal(out[2]?.constituencyNo, "1")
  assert.equal(out[2]?.listPosition, null)
  assert.equal(out[3]?.constituencyNo, null)
})

// Every paper type seen in the live bv-hh feed (Nov 2026) must get a plain-language label without AI;
// prefix order matters, so check the tricky ones land on the right entry.
test("paper types: all live kinds have a plain label", () => {
  const live = [
    "Mitteilungsvorlage Bezirksamt", "Mitteilungsvorlage vorsitzendes Mitglied", "Mitteilung öffentlich", "Vorlage öffentlich",
    "Antrag öffentlich", "Antrag", "Kleine Anfrage nach § 24 BezVG", "Beschlussempfehlung Ausschuss", "Anfrage nach § 27 BezVG",
    "gemeinsamer Antrag", "Dringlichkeitsantrag", "Kleine Anfrage gem. § 24 BezVG", "Antwort zu Anfragen",
    "Antwort/Stellungnahme gem. § 27 BezVG", "Beschlussvorlage", "Große Anfrage nach § 24 BezVG", "Eingabe",
  ]
  for (const k of live) assert.ok(glossaryKind(k), k)
  assert.equal(glossaryKind("Mitteilungsvorlage Bezirksamt")?.label.de, "Info vom Bezirksamt")
  assert.equal(glossaryKind("Mitteilungsvorlage vorsitzendes Mitglied")?.label.de, "Info von der Vorsitzenden")
  assert.equal(glossaryKind("Große Anfrage nach § 24 BezVG")?.label.de, "Große Frage an das Amt")
  assert.equal(glossaryKind("Beschlussvorlage")?.label.de, "Vorschlag zum Abstimmen")
})
