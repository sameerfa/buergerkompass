import { getTableColumns, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { addDaysIso, formatDate, formatDistance, forYouLabelOf, NEAR_RADIUS_M, same, todayIso, type DetailView, type ListItem, type Localized, type NextUp, type Scope, type SourceRef, topicsOf, type Step, type TimelineStep, withNowSource } from "@workspace/shared-kernel"

import { items } from "./schema"

export { items } from "./schema"

/** An item as the screens need it: everything but the geometry (lat/lon place it). */
export type ProjectRow = Omit<typeof items.$inferSelect, "geom">
type Row = ProjectRow & { dist: number; inBezirk: boolean }

const BAUSTELLEN_SRC: SourceRef = {
  url: "https://api.hamburg.de/datasets/v1/baustellen",
  fetchedAt: "",
  licence: "dl-de/by-2.0, Freie und Hansestadt Hamburg",
}
const VERKEHR_SRC: SourceRef = {
  url: "https://geodienste.hamburg.de/wfs_verkehrsinformation",
  fetchedAt: "",
  licence: "dl-de/by-2.0, Freie und Hansestadt Hamburg, Polizei Hamburg",
}
const BPLAN_SRC: SourceRef = {
  url: "https://api.hamburg.de/datasets/v1/bplaene",
  fetchedAt: "",
  licence: "dl-de/by-2.0, Freie und Hansestadt Hamburg",
}

/** Known organisation names, shortened for lists (long form in the sheet). */
const ORG_SHORT: Record<string, Localized> = {
  "Landesbetrieb Straßen, Brücken und Gewässer": { de: "Stadt Hamburg (LSBG)", en: "City of Hamburg (LSBG)" },
  LSBG: { de: "Stadt Hamburg (LSBG)", en: "City of Hamburg (LSBG)" },
}

function orgLabel(org: string | null): Localized | undefined {
  if (!org) return undefined
  return ORG_SHORT[org] ?? same(org)
}

function statusOf(r: Row, today: string): DetailView["status"] {
  if (r.source === "bplan") {
    if (r.stage !== "done") return { label: { de: "Wird noch geplant", en: "Still being planned" }, tone: "neutral" }
    if (!r.endsOn) return { label: { de: "Verfahren abgeschlossen", en: "Procedure finished" }, tone: "neutral" }
    const m = formatDate(r.endsOn, "month")
    return { label: { de: `Gilt seit ${m.de}`, en: `In force since ${m.en}` }, tone: "neutral" }
  }
  if (r.stage === "done") {
    const when = r.endsOn ?? r.goneAt?.toISOString().slice(0, 10)
    return when
      ? { label: { de: `Fertig seit ${formatDate(when, "month").de}`, en: `Finished ${formatDate(when, "month").en}` }, tone: "neutral" }
      : { label: { de: "Fertig", en: "Finished" }, tone: "neutral" }
  }
  if (r.endsOn && r.endsOn <= addDaysIso(today, 30)) {
    const d = formatDate(r.endsOn)
    return { label: { de: `Endet ${d.de}`, en: `Ends ${d.en}` }, tone: "ending" }
  }
  if (r.endsOn) {
    const m = formatDate(r.endsOn, "month")
    return { label: { de: `Läuft bis ${m.de}`, en: `Running until ${m.en}` }, tone: "active" }
  }
  return { label: { de: "Läuft gerade", en: "Running now" }, tone: "active" }
}

function stepOf(r: Row): Step {
  // A Bebauungsplan in force is decided, not built: "Umgesetzt" is only for finished construction.
  if (r.source === "bplan") return r.stage === "planned" ? "beratung" : "entschieden"
  return r.stage === "done" ? "fertig" : "umsetzung"
}

/** Timeline from what the source shows. A plan that left the list is "no longer listed", not "adopted"; only a plan in the "festgestellt" list (ends_on set) is "in force". */
function timelineOf(r: Row): TimelineStep[] {
  if (r.source === "bplan") {
    if (r.stage === "done" && r.endsOn) {
      const since = formatDate(r.endsOn)
      return [
        { label: { de: "In Planung", en: "Being planned" }, state: "done" },
        { label: { de: "Plan gilt", en: "Plan in force" }, text: { de: `Seit ${since.de}`, en: `Since ${since.en}` }, state: "now" },
      ]
    }
    return r.stage === "planned"
      ? [
          { label: { de: "In Planung", en: "Being planned" }, text: { de: "Das Verfahren läuft.", en: "The procedure is running." }, state: "now" },
          { label: { de: "Plan gilt", en: "Plan in force" }, text: { de: "Wenn der Plan festgestellt ist, gilt er.", en: "Once adopted, the plan applies." }, state: "later" },
        ]
      : [
          { label: { de: "In Planung", en: "Being planned" }, state: "done" },
          { label: { de: "Nicht mehr im Verfahren", en: "No longer in procedure" }, text: { de: "Nicht mehr als laufendes Verfahren gelistet.", en: "No longer listed as a running procedure." }, state: "now" },
        ]
  }
  const from = r.startsOn ? formatDate(r.startsOn) : null
  const to = r.endsOn ? formatDate(r.endsOn) : null
  return r.stage === "done"
    ? [
        { label: { de: "Wird umgesetzt", en: "Being carried out" }, text: from ? { de: `Ab ${from.de}`, en: `From ${from.en}` } : undefined, state: "done" },
        { label: { de: "Fertig", en: "Finished" }, text: to ? { de: `Seit ${to.de}`, en: `Since ${to.en}` } : undefined, state: "now" },
      ]
    : [
        { label: { de: "Wird umgesetzt", en: "Being carried out" }, text: from ? { de: `Seit ${from.de}`, en: `Since ${from.en}` } : undefined, state: "now" },
        { label: { de: "Fertig", en: "Finished" }, text: to ? { de: `Geplant bis ${to.de}`, en: `Planned until ${to.en}` } : undefined, state: "later" },
      ]
}

export function toDetailView(r: Row, today = todayIso()): ListItem {
  const topics = topicsOf(r.short?.de, r.title, r.about?.de, typeof (r.props as Record<string, unknown>)?.anlass === "string" ? ((r.props as Record<string, string>).anlass) : null)
  // No distance without an address (only a Bezirk picked): no "Wie weit weg?", nothing marked as near.
  const known = Number.isFinite(r.dist)
  const dist = known ? formatDistance(r.dist) : null
  const distFact = dist ? [{ label: { de: "Wie weit weg?", en: "How far away?" }, value: dist }] : []
  const draft = Boolean(r.about) && !r.reviewed
  if (r.source === "bplan") {
    const done = r.stage === "done"
    const view: DetailView = {
      ref: { domain: "projects", id: r.id },
      kind: { de: `Bebauungsplan · ${r.title}`, en: `Development plan · ${r.title}` },
      title: !done && r.short ? r.short.de : r.title,
      status: statusOf(r, today),
      about: done
        ? {
            de: "Ein Bebauungsplan legt fest, was auf einer Fläche gebaut werden darf. Dieser ist fertig und gilt jetzt: Bauanträge hier richten sich nach ihm.",
            en: "A development plan sets out what may be built on an area. This one is finished and now in force: building applications here must follow it.",
          }
        : (r.about ?? {
            de: "Ein Bebauungsplan legt fest, was hier künftig gebaut werden darf. Dieser Plan ist noch nicht beschlossen. Was genau er vorsieht, steht auf der Seite der Stadt.",
            en: "A development plan sets out what may be built here in future. This one is not decided yet. What exactly it proposes is on the city's page.",
          }),
      forYou: done ? undefined : (r.forYou ?? undefined),
      forYouLabel: done || !r.forYou ? undefined : forYouLabelOf(stepOf(r)),
      more: done ? undefined : (r.more ?? undefined),
      aiDraft: (!done && draft) || undefined,
      facts: [
        { label: { de: "Name des Plans", en: "Plan name" }, value: same(r.title) },
        ...(done && r.endsOn ? [{ label: { de: "Gilt seit", en: "In force since" }, value: formatDate(r.endsOn) }] : []),
        ...(r.bezirk ? [{ label: { de: "Welcher Bezirk?", en: "Which district?" }, value: same(r.bezirk) }] : []),
        ...distFact,
      ],
      officialLink: r.link ? { url: r.link, owner: "city", pdf: /\.pdf($|\?)/i.test(r.link) || r.link.includes("/file/") } : undefined,
      sources: [BPLAN_SRC],
      topics: topics.length ? topics : ["wohnen"],
      timeline: r.link ? withNowSource(timelineOf(r), { domain: "projects", id: r.id }) : timelineOf(r),
    }
    return {
      id: r.id,
      view,
      stage: r.stage,
      step: stepOf(r),
      topics: view.topics,
      short: !done && r.short ? r.short : { de: `Bebauungsplan ${r.title}`, en: `Development plan ${r.title}` },
      // With a plain title ("Schulen und Büros am Rübenkamp") the plan's name moves to the line below.
      sub:
        !done && r.short
          ? { de: [`Bebauungsplan ${r.title}`, dist?.de].filter(Boolean).join(" · "), en: [`Development plan ${r.title}`, dist?.en].filter(Boolean).join(" · ") }
          : { de: [dist?.de, r.bezirk].filter(Boolean).join(" · "), en: [dist?.en, r.bezirk].filter(Boolean).join(" · ") },
      point: { lat: r.lat, lon: r.lon },
      distanceM: known ? r.dist : undefined,
      scope: scopeOf(r),
      date: r.endsOn ?? r.firstSeen.toISOString().slice(0, 10),
      ongoing: r.stage === "planned",
    }
  }

  if (r.source === "verkehr") return roadworksView(r, today, topics, dist)

  const p = r.props as Record<string, string | boolean | undefined>
  const official = [p.anlass].filter((x): x is string => typeof x === "string" && x.length > 0).join(" ")
  const facts: DetailView["facts"] = []
  const org = orgLabel(r.org)
  if (org) facts.push({ label: { de: "Wer macht das?", en: "Who's doing it?" }, value: org })
  if (r.startsOn || r.endsOn) {
    const from = r.startsOn ? formatDate(r.startsOn) : undefined
    const to = r.endsOn ? formatDate(r.endsOn) : undefined
    facts.push({
      label: { de: "Wie lange?", en: "How long?" },
      value: { de: [from?.de, to?.de].filter(Boolean).join(" – "), en: [from?.en, to?.en].filter(Boolean).join(" – ") },
    })
  }
  if (typeof p.istoepnveingeschraenkt === "boolean") {
    facts.push({
      label: { de: "Bus und Bahn?", en: "Buses and trains?" },
      value: p.istoepnveingeschraenkt ? { de: "Ja, betroffen", en: "Yes, affected" } : { de: "Nein", en: "No" },
    })
  }
  facts.push(...distFact)
  if (typeof p.mehrwert === "string" && p.mehrwert) facts.push({ label: { de: "Gut zu wissen", en: "Good to know" }, value: same(p.mehrwert) })
  if (r.title !== (r.short?.de ?? r.title)) facts.push({ label: { de: "Offizieller Name", en: "Official name" }, value: same(r.title) })

  const forYouOfficial = [p.umfang, p.istoepnveingeschraenkt ? p.oevnveinschraenkungen : undefined]
    .filter((x): x is string => typeof x === "string" && x.length > 0)
    .join(" ")

  const view: DetailView = {
    ref: { domain: "projects", id: r.id },
    period: { from: r.startsOn ?? undefined, to: r.endsOn ?? undefined },
    kind: r.stage === "done" ? { de: "Fertig", en: "Finished" } : { de: "Projekt in Umsetzung", en: "Project under way" },
    title: r.short?.de ?? r.title,
    status: statusOf(r, today),
    about: r.about ?? (official ? same(official) : undefined),
    forYou: r.stage === "done" ? undefined : (r.forYou ?? (forYouOfficial ? same(forYouOfficial) : undefined)),
    forYouLabel: forYouLabelOf(stepOf(r)),
    aiDraft: draft || undefined,
    facts,
    officialLink: r.link ? { url: r.link, owner: "official", pdf: /\.pdf($|\?)/i.test(r.link) } : undefined,
    sources: [BAUSTELLEN_SRC],
    topics,
    timeline: r.link ? withNowSource(timelineOf(r), { domain: "projects", id: r.id }) : timelineOf(r),
  }
  return {
    id: r.id,
    view,
    stage: r.stage,
    step: stepOf(r),
    topics,
    short: r.short ?? same(r.title),
    sub: { de: [dist?.de, org?.de].filter(Boolean).join(" · "), en: [dist?.en, org?.en].filter(Boolean).join(" · ") },
    point: { lat: r.lat, lon: r.lon },
    distanceM: known ? r.dist : undefined,
    scope: scopeOf(r),
    date: r.endsOn ?? r.startsOn ?? undefined,
    ongoing: r.stage === "underway",
  }
}

/** Roadworks from the police traffic reports: texts straight from the report (see ./verkehr), no AI. */
/** `dist` is null when only a Bezirk was chosen (no address): then nothing about distance is shown. */
function roadworksView(r: Row, today: string, topics: ReturnType<typeof topicsOf>, dist: Localized | null): ListItem {
  const p = r.props as Record<string, string | undefined>
  const facts: DetailView["facts"] = [{ label: { de: "Wer meldet das?", en: "Who reports it?" }, value: { de: "Polizei Hamburg (Verkehrsmeldung)", en: "Hamburg Police (traffic report)" } }]
  if (r.startsOn || r.endsOn) {
    const from = r.startsOn ? formatDate(r.startsOn) : undefined
    const to = r.endsOn ? formatDate(r.endsOn) : undefined
    facts.push({
      label: { de: "Wie lange?", en: "How long?" },
      value: { de: [from?.de, to?.de].filter(Boolean).join(" – "), en: [from?.en, to?.en].filter(Boolean).join(" – ") },
    })
  }
  if (dist) facts.push({ label: { de: "Wie weit weg?", en: "How far away?" }, value: dist })
  if (p.description) facts.push({ label: { de: "Meldung im Wortlaut", en: "Report as worded" }, value: same(p.description.replace(/\s*\n\s*/g, " · ")) })
  const title = r.short?.de ?? r.title
  const view: DetailView = {
    ref: { domain: "projects", id: r.id },
    period: { from: r.startsOn ?? undefined, to: r.endsOn ?? undefined },
    kind: { de: "Baustelle laut Polizei", en: "Roadworks reported by the police" },
    title,
    status: statusOf(r, today),
    about: r.about ?? undefined,
    forYou: r.forYou ?? undefined,
    forYouLabel: forYouLabelOf(stepOf(r)),
    facts,
    sources: [VERKEHR_SRC],
    topics: topics.length ? topics : ["verkehr"],
    timeline: timelineOf(r),
  }
  return {
    id: r.id,
    view,
    stage: r.stage,
    step: stepOf(r),
    topics: view.topics!,
    short: r.short ?? same(title),
    sub: { de: [dist?.de, "Polizei-Meldung"].filter(Boolean).join(" · "), en: [dist?.en, "Police report"].filter(Boolean).join(" · ") },
    point: { lat: r.lat, lon: r.lon },
    distanceM: Number.isFinite(r.dist) ? r.dist : undefined,
    scope: scopeOf(r),
    date: r.endsOn ?? r.startsOn ?? undefined,
    ongoing: r.stage === "underway",
  }
}

function scopeOf(r: Row): Scope {
  if (r.dist <= NEAR_RADIUS_M) return "near" // false for NaN: no address, nothing is near
  if (r.inBezirk) return "bezirk"
  return "city"
}

/**
 * A police report of the same works Bauweiser already lists (e.g. the closure at Kämmererufer during the gas
 * pipe works): Bauweiser's entry explains more, so the report is left out. Same works = within 60 m of a running
 * Bauweiser site.
 */
const OVERLAPS_BAUWEISER = sql`exists (select 1 from projects.items b where b.source = 'baustelle' and b.stage <> 'done'
  and ST_DWithin(b.geom::geography, ${items.geom}::geography, 60))`

/** What any screen shows: finished items only for 2 years; police reports only while running and not already a Bauweiser site. */
const SHOWN = sql`(${items.stage} <> 'done' or coalesce(${items.goneAt}, ${items.endsOn}::timestamptz, now()) > now() - interval '2 years')
  and not (${items.source} = 'verkehr' and (${items.stage} = 'done' or ${OVERLAPS_BAUWEISER}))`

/**
 * Every item any screen can show, the same for every visitor: finished items only for 2 years
 * (gone from the source, or ended / in force). Small (a few hundred rows city-wide), so the app keeps
 * it in a shared cache; each visitor only reads the distances (projectDistances).
 */
export async function projectRows(): Promise<ProjectRow[]> {
  const { geom: _geom, ...cols } = getTableColumns(items)
  return db()
    .select(cols)
    .from(items)
    .where(SHOWN)
}

/**
 * Metres from a point to every item, as PostGIS measures them (to the nearest edge of an area or a
 * line, 0 inside it). Only ids and numbers, about 10 KB, so it stays a per-visitor query.
 */
export async function projectDistances(lat: number, lon: number): Promise<Map<string, number>> {
  const pt = sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)::geography`
  const rows = await db()
    .select({ id: items.id, d: sql<number>`ST_Distance(${items.geom}::geography, ${pt})` })
    .from(items)
    .where(SHOWN)
  return new Map(rows.map((r) => [r.id, Number(r.d)]))
}

type ProjectsOpts = {
  lat: number
  lon: number
  scope: Scope
  bezirk: string | null
  /** False when only a Bezirk was picked: the point is the Bezirksamt, not a home, so nothing counts as near. */
  exact?: boolean
}

/** One query per screen (ADR-004), now from the shared rows: everything in the radius, plus the Bezirk or the whole city when asked. */
export async function projectsFor(opts: ProjectsOpts): Promise<{ items: ListItem[]; nextUp: NextUp[] }> {
  const [rows, dist] = await Promise.all([projectRows(), projectDistances(opts.lat, opts.lon)])
  return projectsFrom(rows, opts, dist)
}

/**
 * What one visitor sees from the shared rows and their distances (projectDistances): everything in the radius, plus the Bezirk or the whole
 * city when asked, nearest first (at most 1,500). Also returns "Als Nächstes bei dir": works starting
 * or ending in the next 3 weeks within the radius.
 */
export function projectsFrom(all: ProjectRow[], opts: ProjectsOpts, dist: Map<string, number>): { items: ListItem[]; nextUp: NextUp[] } {
  const exact = opts.exact ?? true
  const rows = all
    .map((r) => {
      // An item added since the distances were read has none yet: it sorts last and isn't "near".
      const d = dist.get(r.id) ?? Number.POSITIVE_INFINITY
      const inBezirk = r.bezirk === (opts.bezirk ?? "")
      const near = exact && d <= NEAR_RADIUS_M
      return { r, d, inBezirk, near }
    })
    .filter((x) => (opts.scope === "near" ? (exact ? x.near : x.inBezirk) : opts.scope === "bezirk" ? x.near || x.inBezirk : true))
    .sort((x, y) => x.d - y.d)
    .slice(0, 1500)
  const today = todayIso()
  const horizon = addDaysIso(today, 21)
  const list: ListItem[] = []
  const nextUp: NextUp[] = []
  for (const x of rows) {
    const row: Row = { ...x.r, dist: exact ? x.d : Number.NaN, inBezirk: x.inBezirk }
    const li = toDetailView(row, today)
    list.push(li)
    if ((row.source !== "baustelle" && row.source !== "verkehr") || !(row.dist <= NEAR_RADIUS_M) || row.goneAt) continue
    const name = li.short ?? same(li.view.title)
    if (row.startsOn && row.startsOn > today && row.startsOn <= horizon) {
      const d = formatDate(row.startsOn, "dayShort")
      nextUp.push({ date: row.startsOn, ref: row.id, text: { de: `${d.de}: ${name.de} – geht los`, en: `${d.en}: ${name.en} – starts` } })
    } else if (row.endsOn && row.endsOn >= today && row.endsOn <= horizon) {
      const d = formatDate(row.endsOn, "dayShort")
      nextUp.push({ date: row.endsOn, ref: row.id, text: { de: `${d.de}: ${name.de} – soll fertig sein`, en: `${d.en}: ${name.en} – due to finish` } })
    }
  }
  nextUp.sort((a, b) => a.date.localeCompare(b.date))
  return { items: list, nextUp: nextUp.slice(0, 3) }
}
