// The shared rule library for text from official PDFs and pages (quellen-uebersicht.md §F).
// Every case comes from a real source; the source and date are noted next to it.
//   pnpm test
import assert from "node:assert/strict"
import { test } from "node:test"

import { dateRange, deadlineAfter, fixAccents, foldGerman, germanDates, joinLines, planKey, timeOf } from "../packages/shared-kernel/src/text-rules"

test("accents given as a separate mark (Bürgerschaft handbook, Feb 2026)", () => {
  assert.equal(fixAccents("Barth-Dworzy´nski"), "Barth-Dworzyński")
  assert.equal(fixAccents("Flächen"), "Flächen")
})

test("line breaks: word break before a small letter, compound before a capital (Amtlicher Anzeiger 93/2026)", () => {
  assert.equal(joinLines("Der Stadtentwicklungsausschuss der Bezirksversamm-\nlung Hamburg-Nord"), "Der Stadtentwicklungsausschuss der Bezirksversammlung Hamburg-Nord")
  assert.equal(joinLines("den Bebauungsplan-\nEntwurf"), "den Bebauungsplan-Entwurf")
})

test("umlauts and plan names match across sources (prosin 'Lohbruegge', DiPlan 'Lohbrügge94')", () => {
  assert.equal(foldGerman("Lohbrügge Straße"), "lohbruegge strasse")
  assert.equal(planKey("Lohbrügge94"), planKey("Lohbruegge 94"))
  assert.equal(planKey("Bebauungsplan-Entwurf Lohbrügge 94"), "lohbruegge94")
  assert.equal(planKey("Langenhorn 76 „Diekmoor“"), "langenhorn76")
})

test("dates, also when the PDF lost the dot (Amtlicher Anzeiger 91/2026)", () => {
  assert.deepEqual(germanDates("am Mitt\nwoch, dem 25 November 2026, um 13 30 Uhr").map((d) => d.iso), ["2026-11-25"])
  assert.deepEqual(germanDates("vom 03.12.2026 und am 1. März 2027").map((d) => d.iso), ["2026-12-03", "2027-03-01"])
  assert.deepEqual(germanDates("§ 3 Absatz 2 und 45 Tage"), [])
})

test("date ranges (Anzeiger 91/2026, U5 notice Aug 2026)", () => {
  assert.deepEqual(dateRange("werden in der Zeit vom 23. November 2026 bis ein-\nschließlich 22. Dezember 2026 im Internet"), { from: "2026-11-23", to: "2026-12-22" })
  assert.deepEqual(dateRange("in der Zeit vom 1. September 2026 bis zum 30. September 2026\nbewirkt."), { from: "2026-09-01", to: "2026-09-30" })
  assert.equal(dateRange("am 3. Dezember 2026"), null)
})

test("deadline after a keyword, not the first 'bis' (U5 notice Aug 2026)", () => {
  const t = "kann bis zwei Wo-\nchen nach Ablauf der Auslegungsfrist Einwendungen erheben.\nEinwendungen, Stellungnahmen und Äußerungen können demnach bis zum 14. Oktober 2026 schrift-\nlich"
  assert.equal(deadlineAfter(t, /Einwendungen/i), "2026-10-14")
  assert.equal(deadlineAfter("Einwendungen sind schriftlich einzureichen.", /Einwendungen/i), null)
})

test("times: 18.00, 13 30 (lost colon), 9:15", () => {
  assert.equal(timeOf("um 18.00 Uhr in der Pausenhalle"), "18:00")
  assert.equal(timeOf("um 13 30 Uhr statt"), "13:30")
  assert.equal(timeOf("ab 9:15 Uhr"), "09:15")
  assert.equal(timeOf("ohne Uhrzeit"), null)
})

test("repeated participation: the current range, not the earlier one named first (Anzeiger 83/2026)", async () => {
  const { latestRange, dateRanges } = await import("../packages/shared-kernel/src/text-rules")
  const t =
    "Nach der ersten Beteiligung der Öffentlichkeit gemäß\n§ 3 Absatz 2 BauGB vom 12. November 2024 bis einschließ-\nlich 12. Dezember 2024 (Amtl. Anz. S. 1912) sind folgende Änderungen beabsichtigt …\nDer Entwurf wird in der Zeit vom 27. Oktober 2026 bis einschließlich 26. November 2026 im Internet veröffentlicht"
  assert.equal(dateRanges(t).length, 2)
  assert.deepEqual(latestRange(t), { from: "2026-10-27", to: "2026-11-26" })
})
