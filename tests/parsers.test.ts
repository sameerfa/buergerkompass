// Regression tests for the parts that read outside formats. If a source changes shape, these fail first.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"
import writeExcelFile from "write-excel-file/node"

import { parseAddress } from "../packages/domains/area/src/index"
import { parseSalary, estimate } from "../packages/domains/budget/src/index"
import { bvhhToOParl, parseFeed } from "../packages/domains/decisions/src/ingest"
import { fromOParlJson, reuseStoredIds, toRow } from "../packages/domains/decisions/src/oparl"
import { glossaryKind } from "../packages/domains/decisions/src/kinds"
import { isPublicRecipient, parseGrants } from "../packages/domains/funding/src/ingest"
import { deDate, planName } from "../packages/domains/projects/src/ingest"
import { constituencyNo, fractionName, parseMemberTable } from "../packages/domains/representation/src/ingest"
import { formatDistance } from "../packages/shared-kernel/src/index"

test("address input → street + number", () => {
  assert.deepEqual(parseAddress("Osterstraße 24"), { street: "Osterstraße", number: "24" })
  assert.deepEqual(parseAddress("Eiffestraße 60 a"), { street: "Eiffestraße", number: "60a" })
  assert.deepEqual(parseAddress("Max-Brauer-Allee, 100"), { street: "Max-Brauer-Allee", number: "100" })
  assert.equal(parseAddress("Osterstraße"), null)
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

test("bv-hh items reach the table unchanged through the OParl shape", () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>x</title>
    <item><title>23-1344 — Sitzbänke</title><link>https://bv-hh.de/hamburg-mitte/documents/123</link>
    <pubDate>Tue, 20 Jan 2026 10:00:00 +0100</pubDate><description>Hamburg-Mitte · Bänke.</description><category>Antrag</category></item>
    <item><title>Ohne Nummer</title><link>https://bv-hh.de/altona/documents/9</link><description>Altona</description></item>
    </channel></rss>`
  for (const p of parseFeed(xml)) assert.deepEqual(toRow(bvhhToOParl(p)), p)
})

test("OParl Paper JSON → paper row", () => {
  const row = toRow(
    fromOParlJson(
      {
        id: "https://oparl.example.org/paper/42",
        type: "https://schema.oparl.org/1.1/Paper",
        name: "Sitzbänke für die Carl-Petersen-Straße",
        reference: "23-1344",
        paperType: "Antrag",
        date: "2026-01-20",
        created: "2013-05-01T00:00:00+02:00",
        web: "https://ris.example.org/vo020.asp?VOLFDNR=42",
      },
      "Hamburg-Mitte"
    )!
  )
  assert.equal(row.id, "https://ris.example.org/vo020.asp?VOLFDNR=42") // the web page, shown as "official link"
  assert.equal(row.number, "23-1344")
  assert.equal(row.kind, "Antrag")
  assert.equal(row.bezirk, "Hamburg-Mitte")
  assert.equal(row.publishedAt?.toISOString(), "2026-01-20T00:00:00.000Z") // the paper's date, not the record's
  assert.equal(fromOParlJson({ id: "x", name: "y", deleted: true }, null), null)
})

test("switching sources: a paper stored from bv-hh is matched by Bezirk + number + title, never guessed", () => {
  const bv = (n: string, title: string, id: string) => ({ id: `https://bv-hh.de/hamburg-mitte/documents/${id}`, bezirk: "Hamburg-Mitte", number: n, title })
  const stored = [
    bv("23-1344", "Sitzbänke für die Carl-Petersen-Straße", "1"),
    bv("21-3818", "ALLRIS verbessern", "2"),
    bv("21-3818", "ALLRIS verbessern (beschlossene Fassung)", "3"),
    bv("22-0001", "Doppelt", "4"),
    bv("22-0001", "Doppelt", "5"),
  ]
  const ris = (n: string, title: string) => ({ id: `https://ris.example.org/${n}`, bezirk: "Hamburg-Mitte", number: n, title })
  const out = reuseStoredIds([ris("23-1344", "Sitzbänke  für die Carl-Petersen-Straße"), ris("21-3818", "ALLRIS verbessern (beschlossene Fassung)"), ris("22-0001", "Doppelt"), ris("99-0001", "Neu")], stored)
  assert.deepEqual(
    out.map((r) => r.id),
    ["https://bv-hh.de/hamburg-mitte/documents/1", "https://bv-hh.de/hamburg-mitte/documents/3", "https://ris.example.org/22-0001", "https://ris.example.org/99-0001"]
  )
  // Within one source nothing is merged, so bv-hh behaves exactly as before.
  assert.equal(reuseStoredIds([bv("23-1344", "Sitzbänke für die Carl-Petersen-Straße", "9")], stored)[0]?.id, "https://bv-hh.de/hamburg-mitte/documents/9")
})

test("grants: latest decision per INEZ wins, recoveries drop out", async () => {
  // The city's file has real date cells; older exports had "dd.mm.yyyy" text. Both must read the same.
  const date = { value: new Date(Date.UTC(2025, 5, 1)), type: Date, format: "dd.mm.yyyy" }
  const rows = [
    ["INEZ-Nummer", "Bescheiddatum", "Bescheidart", "Zuwendungsempfänger", "Behörde", "Zuwendungszweck", "Zuwendungssumme"],
    ["A1", "01.02.2025", "Zuwendungsbescheid", "Kulturladen e.V.", "Bezirksamt Hamburg-Mitte", "Kulturarbeit", 1000],
    ["A1", date, "Änderungsbescheid", "Kulturladen e.V.", "Bezirksamt Hamburg-Mitte", "Kulturarbeit", 1500],
    ["B2", "01.02.2025", "Zuwendungsbescheid", "Max Mustermann", "Behörde für Kultur und Medien", "Stipendium", 500],
    ["B2", "01.09.2025", "Rückforderungsbescheid", "Max Mustermann", "Behörde für Kultur und Medien", "Stipendium", 500],
  ]
  const file = await writeExcelFile(rows as Parameters<typeof writeExcelFile>[0]).toBuffer()
  const out = await parseGrants(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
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
