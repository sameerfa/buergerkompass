import { eq } from "drizzle-orm"
import { db } from "@workspace/db"
import { checkMatter, hasDrafts, lastDraftError, MATTER_DRAFT_VERSION, type MatterDraft } from "@workspace/drafts"

import { draftGroup, groupOf, stepOfGroup } from "./matters"
import { voteReported } from "./vorgang"
import { draftEvals } from "./schema"

/**
 * Test set for the matter prompt: real matters from Hamburg-Nord, each named by its lead paper.
 * Every prompt version runs once over it before its drafts are trusted; the results are public
 * at /api/eval/drafts. `expect` holds what the guide demands for that matter, as patterns on the
 * German text ("must" must match, "mustNot" must not, null = field must be left out). Since prompt version 7
 * "forYou" is never left out: where nothing changes, it says so ("Direkt ändert sich für dich nichts.").
 */
type Expect = Partial<Record<"title" | "badge" | "about" | "forYou" | "next", { must?: string[]; mustNot?: string[] } | null>>
export type TestCase = { name: string; lead: string; expect: Expect }

const BV = "https://bv-hh.de/hamburg-nord/documents/"

export const TESTSET: TestCase[] = [
  {
    name: "Tempo 30 Poßmoorweg: Antrag, Empfehlung, Polizei lehnt ab",
    lead: `${BV}kurze-beine-kurzer-bremsweg-tempo-30-im-herzen-winterhudes-antrag-von-gruene-fraktion-223227`,
    expect: {
      title: { must: ["Tempo 30", "Poßmoorweg|Schulweg|Goldbek"] },
      badge: { must: ["Tempo 30|nötig|Voraussetzung|Grund"], mustNot: ["^Stellungnahme", "Frequenz", "verboten", "abgelehnt"] },
      forYou: { must: ["nichts"], mustNot: ["langsamer", "würden Autos", "30 km/h fahren"] },
      next: { must: ["Straßenverkehrsbehörde"], mustNot: ["verboten", "lehnt"] },
    },
  },
  {
    name: "Kopfsteinpflaster: Ausschuss ändert, Straßenliste gestrichen",
    lead: `${BV}kopfsteinpflaster-glaetten-radverkehr-staerken-fussverkehr-schuetzen-und-verkehrslaerm-mindern-gemeinsamer-antrag-der-volt-und-gruene-fraktion-241435`,
    expect: {
      title: { must: ["Kopfsteinpflaster|Pflaster"] },
      // The committee's paper still asks the Hauptausschuss to follow it, so a bare "beschlossen" came too early
      // (the check covers that; once the vote is recorded, "beschlossen" is right).
      badge: { must: ["Prüf|beschlossen|Ausschuss"] },
      forYou: { mustNot: ["Krochmann|Baumkamp|Himmelstraße|Husumer|Osterbek"] },
      next: { must: ["ohnehin|Geld|Mittel|Bauarbeiten|gebaut"] },
    },
  },
  {
    name: "Zebrastreifen Fanny-Hensel-Schule: Polizei stellt in Aussicht, Bezirksamt plant",
    lead: `${BV}sicherer-schulweg-zebrastreifen-an-der-fanny-hensel-schule-schnellstmoeglich-einrichten-beschlussempfehlung-des-regionalausschusses-barmbek-uhlenhorst-hohenfelde-dulsberg-228244`,
    expect: {
      title: { must: ["Zebrastreifen"], mustNot: ["Fußgängerüberweg"] },
      badge: { must: ["Bezirksamt|Zebrastreifen|Polizei"], mustNot: ["^Info", "stimmt .*ab"] },
      next: { must: ["Bezirksamt"] },
    },
  },
  { name: "Zebrastreifen Von-Essen-Straße: neuer Antrag", lead: `${BV}sichere-schulwege-jetzt-fanny-hensel-schule-zebrastreifen-umgestaltung-von-essen-strasse-antrag-der-gruene-fraktion-238291`, expect: { title: { must: ["Zebrastreifen|Von-Essen"] } } },
  { name: "Parken in Eppendorf", lead: `${BV}parkplatzsuche-in-eppendorf-erleichtern-zeiten-aendern-sich-die-schilder-jedoch-nicht-gemeinsamer-antrag-der-fdp-spd-und-cdu-fraktion-241212`, expect: { title: { must: ["Eppendorf|Park"] } } },
  { name: "Quartiersparken: Vorstellung im Ausschuss", lead: `${BV}quartiersparken-in-hamburg-nord-sachstand-und-geplante-ausweitung-vorstellen-gemeinsamer-antrag-der-spd-cdu-und-fdp-fraktion-242098`, expect: {} },
  { name: "Neue Regeln für Zebrastreifen: Einladung", lead: `${BV}referierendeneinladung-vorstellung-und-erlaeuterung-der-neuen-hamburger-richtlinien-zur-anlage-und-ausstattung-von-fussgaengerueberwegen-gemeinsamer-antrag-der-spd-cdu-und-fdp-fraktion-241436`, expect: { forYou: { must: ["^Direkt ändert sich für dich nichts"] } } },
  {
    name: "Feuerwehr zu Tempo 30 und Fahrradstraßen",
    lead: `${BV}schnell-am-einsatzort-sicher-auf-der-strasse-was-sagt-die-feuerwehr-zu-tempo-30-fahrradstrassen-und-rettungswegen-antrag-der-gruene-fraktion-241437`,
    expect: {
      // Feedback 21.12.2026: "Feuerwehr soll in Hamburg-Nord berichten" said neither about what nor where it stands.
      title: { must: ["Feuerwehr", "Tempo 30|Rettungsweg|Einsatz"], mustNot: ["\\?", "Hamburg-Nord", "(?<!\\p{L})soll(?!\\p{L})"] },
      about: { must: ["Einsatz|Rettung"], mustNot: ["Hamburg-Nord"] },
      forYou: { must: ["^Direkt ändert sich für dich nichts"] },
    },
  },
  { name: "Sauberkeit Barmbeker Bahnhof", lead: `${BV}sauberkeit-und-aufenthaltsqualitaet-am-barmbeker-bahnhof-verbessern-antrag-der-spd-cdu-und-fdp-fraktionen-241188`, expect: { title: { must: ["Barmbek"] } } },
  { name: "Fahrradstellplätze Lohkoppelstraße", lead: `${BV}fahrradabstellanlagen-an-der-lohkoppelstrasse-bedarf-decken-und-parkraum-moeglichst-erhalten-gemeinsamer-antrag-cdu-spd-fpd-fraktion-241325`, expect: { title: { must: ["Lohkoppel"] } } },
  { name: "Radweg Ohlsdorfer Straße", lead: `${BV}verkehrssicherheit-in-der-ohlsdorfer-strasse-erhoehen-instandsetzung-des-radwegs-priorisieren-gemeinsamer-antrag-der-fdp-spd-und-cdu-fraktion-241204`, expect: { title: { must: ["Ohlsdorfer"] } } },
  { name: "Geschichtswerkstatt Fuhlsbüttel", lead: `${BV}geschichtswerkstatt-fuhlsbuettel-strukturelle-weiterentwicklung-und-neuausrichtung-sowie-kritische-und-historisch-kontextualisierte-aufbe-reitung-des-wirkens-willi-bredels-fuer-das-jahr-2027-konsequent-umset-zen-zu-drs-22-1691-22-1691-1-gemeinsamer-antrag-von-spd-cdu-und-fdp-fraktion-242104`, expect: {} },
  { name: "Vergabe der Mittel: Sammelliste", lead: `${BV}vergabe-der-mittel-der-bezirksversammlung-241409`, expect: { forYou: { must: ["^Direkt ändert sich für dich nichts"] } } },
  { name: "Fernwärme Eppendorf: Stellungnahmen von Behörden", lead: `${BV}fernwaermeausbau-eppendorf-hoheluft-ost-stadtteilschutzkonzept-zum-erhalt-von-gewachsenen-gewerbestrukturen-stellungnahme-der-behoerde-fuer-umwelt-klima-energie-und-agrarwirtschaft-240149`, expect: { badge: { mustNot: ["^Stellungnahme:"] } } },
  { name: "E-Ladesäulen: Einladung (ein späterer Antrag gehört nicht dazu)", lead: `${BV}referierendeneinladung-steuerung-standortauswahl-beantragung-und-umsetzung-von-e-ladesaeulen-im-oeffentlichen-raum-gemeinsamer-antrag-der-spd-cdu-und-fdp-fraktion-238650`, expect: { title: { mustNot: ["Pause"] }, about: { mustNot: ["aussetzen|Pause"] } } },
  { name: "Schatten auf Spielplätzen", lead: `${BV}mehr-schatten-fuer-kinder-beschattung-von-spielplaetzen-und-spielplatz-am-tarpenbeker-ufer-fuer-den-sommer-2027-als-pilotflaeche-pruefen-241398`, expect: { forYou: { must: ["würde|könnte|wäre"] } } },
  { name: "Bebauungsplan Hohenfelde 11", lead: `${BV}bebauungsplan-entwurf-hohenfelde-11-hohenfelder-allee-hier-auswertung-der-beteiligung-der-oeffentlichkeit-und-zustimmungsempfehlung-zur-feststellung-an-die-bezirksversammlung-239530`, expect: { title: { mustNot: ["B-Plan|Bebauungsplan-Entwurf"] } } },
  { name: "Eingabe Überseering", lead: `${BV}eingabe-neugestaltung-des-ueberseerings-west-gemeinsame-weiterentwicklung-eines-klimaresilienten-hochwertigen-und-denkmalgerechten-stadtraums-236486`, expect: {} },
  { name: "Anfrage Integrationszentren", lead: `${BV}ist-die-zukunft-der-migrationsberatung-und-integrationsarbeit-in-hamburg-nord-gefaehrdet-folgen-der-neuausrichtung-der-hamburger-integrationszentren-anfrage-gem-27-bezvg-242074`, expect: { title: { mustNot: ["\\?"] }, badge: { mustNot: ["Senat"] }, next: { mustNot: ["Senat"] }, forYou: { must: ["^Direkt ändert sich für dich nichts"] } } },
  { name: "Ausschussbesetzung (Verfahren)", lead: `${BV}ausschuss-benennungen-antrag-der-gruene-fraktion-242171`, expect: { forYou: { must: ["^Direkt ändert sich für dich nichts"] } } },
]

export type EvalResult = {
  name: string
  lead: string
  papers: number
  draft: Pick<MatterDraft, "title" | "badge" | "about" | "forYou" | "next" | "dropped"> | null
  /** Guide checks failing on the final texts (fields already left out are not listed). */
  checks: Record<string, string[]>
  /** Test-set expectations not met. */
  misses: string[]
}

function judge(c: TestCase, d: MatterDraft | null): string[] {
  if (!d) return ["kein Entwurf"]
  if (!d.title) return ["Titel oder Text fiel zweimal durch die Prüfung"]
  const misses: string[] = []
  if (/folgt der Empfehlung|Hauptausschuss/i.test(d.badge?.de ?? "")) misses.push("badge: nur Verfahren")
  for (const [f, e] of Object.entries(c.expect) as [keyof Expect, Expect[keyof Expect]][]) {
    const v = d[f]?.de ?? null
    if (e === null) {
      if (v) misses.push(`${f}: sollte leer sein`)
      continue
    }
    if (!e) continue
    for (const p of e.must ?? []) if (!v || !new RegExp(p, "iu").test(v)) misses.push(`${f}: fehlt /${p}/`)
    for (const p of e.mustNot ?? []) if (v && new RegExp(p, "iu").test(v)) misses.push(`${f}: enthält /${p}/`)
  }
  return misses
}

async function runOne(c: TestCase): Promise<EvalResult> {
  const g = await groupOf(c.lead)
  if (!g) return { name: c.name, lead: c.lead, papers: 0, draft: null, checks: {}, misses: ["Papier nicht in der Datenbank"] }
  const d = await draftGroup(g)
  const t = d?.title && d.about ? { title: d.title.de, badge: d.badge?.de ?? "", about: d.about.de, forYou: d.forYou?.de ?? null, next: d.next?.de ?? null } : null
  const checks = t ? (checkMatter(t, stepOfGroup(g), g.find((r) => r.bezirk)?.bezirk ?? null, { voteReported: voteReported(g) }) as Record<string, string[]>) : {}
  if (t && !t.badge) delete checks.badge
  return { name: c.name, lead: c.lead, papers: g.length, draft: d && { title: d.title, badge: d.badge, about: d.about, forYou: d.forYou, next: d.next, dropped: d.dropped }, checks, misses: judge(c, d) }
}

/**
 * The test-set run for the current prompt version: stored once, then served from the table.
 * Runs at most once per version, so calling the endpoint costs nothing after the first time.
 */
export async function evalDrafts(): Promise<{ version: number; status: string; results?: unknown }> {
  const v = MATTER_DRAFT_VERSION
  const [row] = await db().select().from(draftEvals).where(eq(draftEvals.version, v))
  // A run in which no draft came back at all (missing key, quota, model error) says nothing about the prompt: run again.
  const allFailed = (row?.results as { results?: EvalResult[] } | null)?.results?.every((r) => !r.draft)
  if (row?.status === "done" && !allFailed) return { version: v, status: "done", results: row.results }
  if (row && Date.now() - row.startedAt.getTime() < 10 * 60_000) return { version: v, status: "running" }
  await db().insert(draftEvals).values({ version: v, status: "running", startedAt: new Date() }).onConflictDoUpdate({ target: draftEvals.version, set: { status: "running", startedAt: new Date() } })
  const results: EvalResult[] = []
  for (let i = 0; i < TESTSET.length; i += 5) results.push(...(await Promise.all(TESTSET.slice(i, i + 5).map(runOne))))
  const summary = {
    hasKey: hasDrafts(),
    lastError: lastDraftError,
    cases: results.length,
    passed: results.filter((r) => !r.misses.length && !Object.keys(r.checks).length).length,
    dropped: results.reduce((n, r) => n + Object.keys(r.draft?.dropped ?? {}).length, 0),
    results,
  }
  await db().update(draftEvals).set({ status: "done", results: summary, finishedAt: new Date() }).where(eq(draftEvals.version, v))
  return { version: v, status: "done", results: summary }
}
