// Local-dev fixture: the prototype's data around Sievekingdamm 3, a community centre in Hamm, so the app runs without the city APIs.
// The address's coordinates and those of projects are approximate (placed at the prototype's distances). Refuses to run against a
// non-local database, so fixture rows never reach production.
//   DATABASE_URL=postgres://... pnpm seed:dev
import { sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { addresses, streets } from "@workspace/area"
import { papers } from "@workspace/decisions"
import { grants } from "@workspace/funding"
import { surveys } from "@workspace/participation"
import { items } from "@workspace/projects"
import { mandates } from "@workspace/representation"

const url = process.env.DATABASE_URL ?? ""
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  console.error("seed:dev only runs against a local database (DATABASE_URL host must be localhost).")
  process.exit(1)
}

const pt = (lon: number, lat: number) => sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)` as unknown as string

async function main() {
  const d = db()
  await d.insert(streets).values([
    { id: "fx-sievekingdamm", name: "Sievekingdamm", label: "Sievekingdamm (OT 121), Hamburg (20535)" },
    { id: "fx-palmaille", name: "Palmaille", label: "Palmaille (OT 204), Hamburg (22767)" },
  ]).onConflictDoNothing()

  await d.insert(addresses).values({
    id: "fx-sievekingdamm-3",
    street: "Sievekingdamm",
    number: "3",
    postcode: "20535",
    stadtteil: "Hamm",
    ortsteil: "121",
    bezirk: "Hamburg-Mitte",
    wkBu: "1",
    wkBt: "18",
    wkBv: "13",
    pk: "41",
    school: "Schule Hohe Landwehr",
    finanzamt: "Hamburg-Hansa",
    amtsgericht: "Hamburg-St. Georg",
    lat: 53.557,
    lon: 10.047,
    geom: pt(10.047, 53.557),
  }).onConflictDoNothing()

  const bs = [
    { id: "bs:fx1", title: "Wartenaubrücke / Denkmalgerechte Instandsetzung", org: "Landesbetrieb Straßen, Brücken und Gewässer", startsOn: "2025-03-01", endsOn: "2027-05-31", link: "https://lsbg.hamburg.de/wartenaubruecke", lon: 10.0352, lat: 53.5665,
      props: { anlass: "Die über 100 Jahre alte, denkmalgeschützte Brücke über den Eilbekkanal (B5) wird unter Verkehr saniert.", umfang: "Autos fahren nur in eine Richtung, Bus 25 fährt weiter. Vollsperrung am Wochenende 11.–13. Dez.", istoepnveingeschraenkt: true } },
    { id: "bs:fx2", title: "Lerchenfeld, Schürbeker Bogen / Sanierung Straßenzug", org: "Landesbetrieb Straßen, Brücken und Gewässer", startsOn: "2025-06-01", endsOn: "2027-04-30", link: "https://lsbg.hamburg.de/resource/blob/1144746/b42308ffb33661c0708229be32a79f73/lerchenfeld-wartenau-faq-data.pdf", lon: 10.0333, lat: 53.5695,
      props: { anlass: "Die Straßen Lerchenfeld und Schürbeker Bogen werden komplett saniert.", istoepnveingeschraenkt: true } },
    { id: "bs:fx3", title: "Bürgerweide / Berlinertordammbrücke - Grundinstandsetzung", org: "Landesbetrieb Straßen, Brücken und Gewässer", startsOn: "2024-09-01", endsOn: "2028-06-30", link: "https://lsbg.hamburg.de/berlinertordammbruecke", lon: 10.0252, lat: 53.5548,
      props: { anlass: "Die Brücke am Berliner Tor wird von Grund auf instandgesetzt, Bus und Bahn sind betroffen.", istoepnveingeschraenkt: true } },
    { id: "bs:fx4", title: "Wendenstraße / Austausch Leitungen", org: "Hamburger Energienetze", startsOn: "2026-09-01", endsOn: "2026-12-04", link: null, lon: 10.0330, lat: 53.5480,
      props: { anlass: "In der Wendenstraße werden Leitungen im Boden ausgetauscht.", istoepnveingeschraenkt: false } },
  ]
  for (const b of bs) {
    await d.insert(items).values({
      id: b.id, source: "baustelle", stage: "underway", title: b.title, org: b.org, startsOn: b.startsOn, endsOn: b.endsOn, link: b.link,
      bezirk: "Hamburg-Mitte", lat: b.lat, lon: b.lon, geom: pt(b.lon, b.lat), props: b.props,
    }).onConflictDoNothing()
  }
  const bp = [
    { id: "bp:Hohenfelde11", title: "Hohenfelde 11", link: "https://bauleitplanung.hamburg.de/file/74dfe061-9728-11e9-94be-00505697774f/c43941ae-e518-4a7e-a9e7-d4cb660fc14c", bezirk: "Hamburg-Nord", lon: 10.0310, lat: 53.5620 },
    { id: "bp:Hammerbrook9", title: "Hammerbrook 9", link: "https://www.hamburg.de/politik-und-verwaltung/behoerden/bukea/themen/hamburgs-gruen/aktuelle-projekte/alster-bille-elbe-gruenzug-", bezirk: "Hamburg-Mitte", lon: 10.0360, lat: 53.5480 },
    { id: "bp:Hamm3", title: "Hamm 3", link: "https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/themen/planen-bauen-wohnen/hamm3-leitartikel-68034", bezirk: "Hamburg-Mitte", lon: 10.0640, lat: 53.5460 },
  ]
  for (const b of bp) {
    await d.insert(items).values({
      id: b.id, source: "bplan", stage: "planned", title: b.title, link: b.link, bezirk: b.bezirk, lat: b.lat, lon: b.lon, geom: pt(b.lon, b.lat), props: {},
    }).onConflictDoNothing()
  }
  await d.insert(items).values({
    id: "bs:fx-u4", source: "baustelle", stage: "done", title: "Zweiter Aufzug U-Bahn Hammer Kirche", org: "Hamburger Hochbahn AG", startsOn: "2022-03-01", endsOn: "2026-02-28",
    link: null, bezirk: "Hamburg-Mitte", lat: 53.5552, lon: 10.0491, geom: pt(10.0491, 53.5552), goneAt: new Date("2026-03-01"),
    props: { anlass: "Der zweite Aufzug steht an der Hammer Landstraße und ist über einen Fußgängertunnel mit der Haltestelle verbunden." },
  }).onConflictDoNothing()

  await d.insert(surveys).values([
    { id: "trockener-bach", title: "Trockener Bach", description: null, districts: "Gesamtstadt Hamburg", status: "aktiv", startsAt: new Date("2026-09-01T00:00:00Z"), endsAt: new Date("2026-12-31T22:59:59Z"), responsible: "Behörde für Umwelt, Klima, Energie und Agrarwirtschaft", link: "https://trockener-bach.beteiligung.hamburg", contributions: 89, comments: 23, lat: 53.55, lon: 10.0, geom: pt(10.0, 53.55) },
    { id: "domachse", title: "Entwicklung der Domachse", description: null, districts: "Bezirk Hamburg-Mitte", status: "inaktiv", startsAt: new Date("2025-10-01T00:00:00Z"), endsAt: new Date("2025-11-15T22:59:59Z"), responsible: "Bezirksamt Hamburg-Mitte", link: "https://domachse.beteiligung.hamburg", contributions: 310, comments: 120, lat: 53.548, lon: 9.996, geom: pt(9.996, 53.548) },
  ]).onConflictDoNothing()

  const BV = "https://bv-hh.de/hamburg-mitte"
  await d.insert(papers).values([
    { id: `${BV}/documents/fx-1`, number: "23-1344", title: "Sitzbänke für die westliche Carl-Petersen-Straße", kind: "Antrag", bezirk: "Hamburg-Mitte", excerpt: "Im westlichen Teil der Carl-Petersen-Straße sollen Sitzbänke aufgestellt werden.", publishedAt: new Date("2026-01-20"), stadtteile: ["Hamm"], streets: [] },
    { id: `${BV}/documents/fx-2`, number: "23-1343.1", title: "Verbesserung der Verkehrsführung und Verkehrssicherheit an der U2-Station Hammer Kirche (Höhe Grünstreifen)", kind: "Mitteilung", bezirk: "Hamburg-Mitte", excerpt: "Das Amt antwortet zur Verkehrsführung am Grünstreifen bei der U2-Station Hammer Kirche.", publishedAt: new Date("2026-06-23"), stadtteile: ["Hamm"], streets: [] },
    { id: `${BV}/documents/fx-3`, number: "23-1618", title: "Verbesserung der Verkehrssituation Diagonalstraße (Antrag der CDU-Fraktion)", kind: "Antrag", bezirk: "Hamburg-Mitte", excerpt: "Der Verkehr in der Diagonalstraße soll besser laufen.", publishedAt: new Date("2026-04-29"), stadtteile: ["Hamm"], streets: [] },
  ]).onConflictDoNothing()

  await d.insert(mandates).values([
    { id: "fx-1", name: "Hansjörg Schmidt", party: "SPD", constituencyNo: "1", constituencyLabel: "1 - Hamburg-Mitte", mandateWon: "constituency", profileUrl: "https://www.abgeordnetenwatch.de/profile/hansjoerg-schmidt" },
    { id: "fx-2", name: "Julia Barth-Dworzynski", party: "SPD", constituencyNo: "1", constituencyLabel: "1 - Hamburg-Mitte", mandateWon: "constituency", profileUrl: "https://www.abgeordnetenwatch.de/profile/julia-barth-dworzynski" },
    { id: "fx-3", name: "Lena Zagst", party: "GRÜNE", constituencyNo: "1", constituencyLabel: "1 - Hamburg-Mitte", mandateWon: "constituency", profileUrl: "https://www.abgeordnetenwatch.de/profile/lena-zagst" },
    { id: "fx-4", name: "Stefanie Blaschka", party: "CDU", constituencyNo: "1", constituencyLabel: "1 - Hamburg-Mitte", mandateWon: "constituency", profileUrl: "https://www.abgeordnetenwatch.de/profile/stefanie-blaschka" },
    { id: "fx-5", name: "David Stoop", party: "Die Linke", constituencyNo: "1", constituencyLabel: "1 - Hamburg-Mitte", mandateWon: "constituency", profileUrl: "https://www.abgeordnetenwatch.de/profile/david-christopher-stoop" },
  ]).onConflictDoNothing()

  await d.insert(grants).values([
    { inez: "fx-1", decidedOn: "2025-03-01", year: 2025, decisionKind: "Zuwendungsbescheid", recipient: "Stadtteilinitiative Hamm e.V.", recipientPublic: true, authority: "Bezirksamt Hamburg-Mitte", purpose: "Kulturladen Hamm, Sievekingdamm 3", periodFrom: "2025-01-01", periodTo: "2026-12-31", amount: 592487 },
    { inez: "fx-2", decidedOn: "2025-05-01", year: 2025, decisionKind: "Zuwendungsbescheid", recipient: "Stadtteilinitiative Hamm e.V.", recipientPublic: true, authority: "Bezirksamt Hamburg-Mitte", purpose: "Hammer Sommerfestival 2025", amount: 45000 },
    { inez: "fx-3", decidedOn: "2025-02-01", year: 2025, decisionKind: "Zuwendungsbescheid", recipient: "Internationaler Bund", recipientPublic: true, authority: "Behörde für Arbeit, Gesundheit, Soziales, Familie und Integration", purpose: "Eltern-Kind-Zentrum Kita Eiffekinder, Eiffestraße 60a, Hamm", amount: 71596 },
  ]).onConflictDoNothing()

  console.log("seeded Hamm fixture (Sievekingdamm 3)")
  process.exit(0)
}

void main()
