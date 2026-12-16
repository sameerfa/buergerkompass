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
