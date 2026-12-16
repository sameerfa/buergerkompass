// Deadlines to have a say: DiPlanBeteiligung list page and UVP portal answer. The fixtures copy the real
// formats (16.12.2026, shortened); the live sources are checked at /api/eval/fristen.
//   pnpm test
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"

import { bezirkOf, parseDiplan, parseUvp, plainText, prettyPlanName } from "../packages/domains/participation/src/hearings"

const fx = (f: string) => readFileSync(new URL(`./fixtures/participation/${f}`, import.meta.url), "utf8")
const day = (d: Date | null) => d?.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })

test("DiPlanBeteiligung: procedures with dates, office, Bezirk and map point", () => {
  const all = parseDiplan(fx("diplan.html"))
  assert.equal(all.length, 3)
  const loh = all.find((h) => h.id === "diplan:b4adbb5e-ef5b-4497-9c2a-c527ac8dbc6e")!
  assert.equal(loh.title, "Lohbrügge 94")
  assert.equal(day(loh.startsAt), "2026-11-23")
  assert.equal(day(loh.endsAt), "2026-12-22")
  assert.equal(loh.bezirk, "Bergedorf")
  assert.equal(loh.responsible, "Bezirksamt Bergedorf - Fachamt Stadt- und Landschaftsplanung SL")
  assert.equal(loh.link, "https://hh.beteiligung.diplanung.de/verfahren/b4adbb5e-ef5b-4497-9c2a-c527ac8dbc6e/public/detail")
  assert.match(loh.about!, /^Mit dem Bebauungsplanverfahren Lohbrügge 94 .* Bergedorf\/Lohbrügge reaktiviert werden\.$/)
  // Bergedorf, near Lohbrügger Markt
  assert.ok(Math.abs(loh.lat! - 53.49) < 0.02 && Math.abs(loh.lon! - 10.21) < 0.02, `${loh.lat},${loh.lon}`)

  const wands = all.find((h) => h.title === "Marienthal 36")!
  assert.equal(wands.bezirk, "Wandsbek")
  assert.equal(wands.responsible, "Freie und Hansestadt Hamburg Bezirksamt Wandsbek")
  assert.equal(day(wands.endsAt), "2026-12-18")

  const harb = all.find((h) => h.title === "Neugraben-Fischbek 74")!
  assert.equal(harb.bezirk, "Harburg")
  // Combining accents ("ä") become one letter.
  assert.match(harb.about!, /Flächen für den Wohnungsbau/)
})

test("DiPlanBeteiligung: a changed page is an error, not an empty list", () => {
  assert.throws(() => parseDiplan("<html><body>Wartungsarbeiten</body></html>"), /layout changed/)
  assert.deepEqual(parseDiplan("<script>var initialProcedures = JSON.parse('\\u005B\\u005D');</script>"), [])
})

test("UVP portal: Hamburg projects with a display period, the latest one counts", () => {
  const all = parseUvp(fx("uvp.xml"))
  // The NDO pipeline had only a screening (no display), Schleswig-Holstein is not ours.
  assert.deepEqual(all.map((h) => h.id), ["uvp:AAAA-U5"])
  const u5 = all[0]!
  assert.equal(day(u5.startsAt), "2026-08-31")
  assert.equal(day(u5.endsAt), "2026-09-29")
  assert.equal(day(u5.hearingAt), "2027-02-15")
  assert.equal(u5.notice, "https://www.uvp-verbund.de/documents-ige-ng/igc_hh/AAAA-U5/260821%20U5%20Amtl%20Anz%20Auslegung.pdf")
  assert.equal(u5.link, "https://www.uvp-verbund.de/trefferanzeige?docuuid=AAAA-U5")
  assert.deepEqual(u5.bbox, [10.0101, 53.5832, 10.0405, 53.595])
  assert.equal(u5.responsible, "Behörde für Verkehr und Mobilitätswende Hamburg")
  assert.throws(() => parseUvp("<html>Fehler</html>"), /no RSS/)
})

test("helpers", () => {
  assert.equal(bezirkOf("Bezirksamt Hamburg-Nord - Fachamt Stadt- und Landschaftsplanung"), "Hamburg-Nord")
  assert.equal(bezirkOf("Bezirksamt Hamburg-Mitte"), "Hamburg-Mitte")
  assert.equal(bezirkOf("Behörde für Stadtentwicklung und Wohnen"), null)
  assert.equal(prettyPlanName("Lohbrügge94"), "Lohbrügge 94")
  assert.equal(prettyPlanName("Neugraben-Fischbek 74"), "Neugraben-Fischbek 74")
  assert.equal(plainText("<p>Erste Zeile<br>zweite &amp; dritte</p><p></p>"), "Erste Zeile\nzweite & dritte")
})

import { isRelevant, kindOf, noticeText, parseIndex, parseIssue, planNameOf, readNotice } from "../packages/domains/participation/src/anzeiger"
import { deadlineAfter } from "../packages/shared-kernel/src/text-rules"

test("Amtlicher Anzeiger: overview and issue page", () => {
  const issues = parseIndex(fx("anzeiger-index.html"))
  assert.deepEqual(issues.map((i) => i.url), [
    "https://www.luewu.de/aanz/ausgabe-nr-98-vom-15-12-2026-seiten-1747-1754-groesse-695-kb/",
    "https://www.luewu.de/aanz/ausgabe-nr-93-vom-24-11-2026-seiten-1539-1546-groesse-15-mb/",
  ])
  const toc = parseIssue(fx("anzeiger-issue.html"))!
  assert.equal(toc.pdf, "https://www.luewu.de/wp-content/uploads/2026/11/AANZ_HH_2026-93.pdf")
  assert.equal(toc.number, 93)
  assert.equal(toc.year, 2026)
  assert.equal(toc.rows.length, 3)
  assert.deepEqual(toc.rows.filter((r) => isRelevant(r.title)).map((r) => r.page), [1540])
  assert.match(toc.rows[2]!.title, /Langenhorn 76 „Diekmoor“/)
})

test("Amtlicher Anzeiger: kinds and plan names from the titles", () => {
  assert.equal(kindOf("Öffentliche Plandiskussion zum Entwurf des Bebauungsplans Langenhorn 76"), "plandiskussion")
  assert.equal(kindOf("Beteiligung der Öffentlichkeit zum Entwurf des Bebauungsplans Lohbrügge 94 gemäß § 3 Absatz 2 des Baugesetzbuchs"), "auslegung")
  assert.equal(kindOf("Planfeststellungsverfahren U5 – Auslegung"), "planfeststellung")
  assert.equal(isRelevant("Herstellung einer Erschließungsanlage in dem Stadtteil Rissen"), false)
  assert.equal(isRelevant("Beschluss zur Aufstellung des Bebauungsplans Lohbrügge 94"), false)
  assert.equal(planNameOf("Öffentliche Plandiskussion zum Entwurf des Bebauungsplans Langenhorn 76 „Diekmoor“ sowie zu"), "Langenhorn 76 „Diekmoor“")
  assert.equal(planNameOf("Beteiligung der Öffentlichkeit zum Entwurf des Bebauungsplans Lohbrügge 94 gemäß § 3"), "Lohbrügge 94")
  assert.equal(planNameOf("Bebauungsplan-Entwurf Neugraben-Fischbek 74"), "Neugraben-Fischbek 74")
})

const toc93 = { pdf: "https://www.luewu.de/wp-content/uploads/2026/11/AANZ_HH_2026-93.pdf", number: 93, year: 2026, rows: [] }

test("Amtlicher Anzeiger: Plandiskussion with date, time, venue and Bezirk", () => {
  const title = "Öffentliche Plandiskussion zum Entwurf des Bebauungsplans Langenhorn 76 „Diekmoor“ sowie zu den parallelen Änderungen des Flächennutzungsplans und des Landschaftsprogramms gemäß § 3 Absatz 1 BauGB"
  const text = noticeText(fx("anzeiger-93.txt"), title)!
  assert.ok(text && !/Wochenmarkt/.test(text) && !/Dienstausweis/.test(text))
  const h = readNotice({ issue: toc93, issueUrl: "https://www.luewu.de/aanz/x/", title, page: 1540, text })!
  assert.equal(h.kind, "plandiskussion")
  assert.equal(h.title, "Langenhorn 76 „Diekmoor“")
  assert.equal(h.planKey, "langenhorn76")
  assert.equal(h.bezirk, "Hamburg-Nord")
  assert.equal(h.hearingAt!.toISOString(), "2026-12-03T17:00:00.000Z")
  assert.equal(h.place, "Pausenhalle der Fritz-Schumacher-Schule, Timmerloh 27-29, 22417 Hamburg")
  assert.equal(h.notice, toc93.pdf)
  assert.equal(h.id, "anzeiger:2026-93-1540-langenhorn76")
})

test("Amtlicher Anzeiger: draft plan with its period, not the earlier 'Aufstellung' notice", () => {
  const issue = { ...toc93, number: 91, pdf: "https://www.luewu.de/wp-content/uploads/2026/11/AANZ_HH_2026-91.pdf" }
  const title = "Beteiligung der Öffentlichkeit zum Entwurf des Bebauungsplans Lohbrügge 94 gemäß § 3 Absatz 2 des Baugesetzbuchs"
  const text = noticeText(fx("anzeiger-91.txt"), title)!
  assert.ok(!/aufzustellen/.test(text))
  const h = readNotice({ issue, issueUrl: "https://www.luewu.de/aanz/y/", title, page: 1525, text })!
  assert.equal(h.kind, "auslegung")
  assert.equal(h.title, "Lohbrügge 94")
  assert.equal(h.planKey, "lohbruegge94")
  assert.equal(h.bezirk, "Bergedorf")
  assert.equal(h.responsible, "Bezirksamt Bergedorf")
  assert.equal(day(h.startsAt), "2026-11-23")
  assert.equal(day(h.endsAt), "2026-12-22")
})

test("UVP notice: the objection deadline", () => {
  assert.equal(deadlineAfter(fx("uvp-notice.txt"), /Einwendungen|Äußerungen/i), "2026-10-14")
})

test("Amtlicher Anzeiger: a reference '(Amtl. Anz. S. 1912)' doesn't end the notice (Anzeiger 83/2026)", () => {
  const pdf =
    "Die Behörde für Gesundheit\nAmtl. Anz. S. 1403\nErneute Beteiligung der Öffentlichkeit\nzum Entwurf des Bebauungsplans\nHafenCity 12/Hamburg-Altstadt 48\nDer Senat hat beschlossen …\nGebiet der Speicherstadt im Stadtteil HafenCity\n(Bezirk Hamburg-Mitte, Ortsteile 103, 102 und 101).\nNach der ersten Beteiligung der Öffentlichkeit gemäß\n§ 3 Absatz 2 BauGB vom 12. November 2024 bis einschließ-\nlich 12. Dezember 2024 (Amtl. Anz. S. 1912) sind folgende Änderungen beabsichtigt:\n… die nachfol-\ngend genannten Unterlagen werden in der Zeit vom 23. Oktober 2026 bis einschließlich 23. November 2026 im\nInternet veröffentlicht\nHamburg, den 13. Oktober 2026\nDie Behörde für Stadtentwicklung und Wohnen\nAmtl. Anz. S. 1406\n"
  const title = "Erneute Beteiligung der Öffentlichkeit zum Entwurf des Bebauungsplans HafenCity 12/Hamburg-Altstadt 48"
  const text = noticeText(pdf, title)!
  assert.match(text, /23\. Oktober 2026/)
  const h = readNotice({ issue: { ...toc93, number: 83 }, issueUrl: "https://www.luewu.de/aanz/z/", title, page: 1406, text })!
  assert.equal(h.title, "HafenCity 12/Hamburg-Altstadt 48")
  assert.equal(h.bezirk, "Hamburg-Mitte")
  assert.equal(day(h.startsAt), "2026-10-23")
  assert.equal(day(h.endsAt), "2026-11-23")
})

test("Amtlicher Anzeiger: the printed table of contents above the first notice doesn't set the Bezirk (Anzeiger 80/2026)", async () => {
  const { isTocLine } = await import("../packages/domains/participation/src/anzeiger")
  assert.equal(isTocLine("Gewässerschau 2026 im Bezirk Eimsbüttel 1349"), true)
  assert.equal(isTocLine("Verbindung mit § 4a Absatz 3 BauGB 1347"), true)
  assert.equal(isTocLine("lich 22. Dezember 2026"), false)
  assert.equal(isTocLine("vom 03.12.2026"), false)
  const pdf =
    "Erneute Beteiligung der Öffentlichkeit zum Ent-\nwurf des Bebauungsplans Altona-Nord 30/Bah-\nrenfeld 79 „Erschließung Fern- und Regional-\nbahnhof Hamburg-Altona“ gemäß § 3 Absatz 2 in\nVerbindung mit § 4a Absatz 3 BauGB 1347\nGewässerschau 2026 im Bezirk Eimsbüttel 1349\n" +
    "Erneute Beteiligung der Öffentlichkeit zum Entwurf\ndes Bebauungsplans Altona-Nord 30/Bahrenfeld 79\nDer Senat hat beschlossen … in der Zeit vom 16. Oktober 2026 bis einschließlich 16. November 2026 …\nHamburg, den 2 Oktober 2026\nDie Behörde für Stadtentwicklung und Wohnen\nAmtl. Anz. S. 1349\n"
  const title = "Erneute Beteiligung der Öffentlichkeit zum Entwurf des Bebauungsplans Altona-Nord 30/Bahrenfeld 79 „Erschließung Fern- und Regionalbahnhof Hamburg-Altona“ gemäß § 3 Absatz 2 in Verbindung mit § 4a Absatz 3 BauGB"
  const h = readNotice({ issue: { ...toc93, number: 80 }, issueUrl: "https://www.luewu.de/aanz/a/", title, page: 1347, text: noticeText(pdf, title)! })!
  assert.equal(h.bezirk, null)
  assert.equal(day(h.endsAt), "2026-11-16")
})
