import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { BEZIRKE, formatDate, forYouLabelOf, same, topicsOf, type DetailView, type ListItem, type Localized, type Scope, type TimelineStep, type TopicKey, wholeSentences, withNowSource } from "@workspace/shared-kernel"

import { motionCounts, tallyActivity, type BezirkActivity } from "./activity"
import { ensureFresh, type FeedKey } from "./ingest"
import { programmeFor } from "./programmes"
import { glossaryKind, partiesOf, STEP_OF, trackOf, type KindLabel, type Track } from "./kinds"
import { kindLabels, papers } from "./schema"
import { allMatters, type MatterRow } from "./matters"
import { eventsIn, groupPapers, leadOf, mergeVorgang, relatedOf, rootOf } from "./vorgang"

import { contactsOf } from "./contacts"
import { upcomingMeetings } from "./meetings"

export { papers } from "./schema"
export { contactsOf, lastSession, nextMeeting } from "./contacts"
export { ingestMeetings } from "./meetings"
export { programmeUrls } from "./programmes"
export type { FeedKey } from "./ingest"
export type { BezirkActivity, PartyActivity } from "./activity"

export type KindMap = Map<string, KindLabel>

/** Friendly label for a paper type: hand-written glossary, then the AI-drafted table, then the raw type. */
export function kindOf(kind: string | null, aiKinds: KindMap): KindLabel | null {
  if (!kind) return null
  return glossaryKind(kind) ?? aiKinds.get(kind) ?? null
}

type Row = typeof papers.$inferSelect


function joinParties(ps: string[]): string {
  return ps.length <= 1 ? (ps[0] ?? "") : `${ps.slice(0, -1).join(", ")} + ${ps[ps.length - 1]}`
}

/** Who brought the paper in, in one phrase. Parties only when the paper names them as submitters. */
function whoOf(track: Track | null, kind: string | null, parties: string[]): Localized | null {
  const k = (kind ?? "").toLowerCase()
  const p = joinParties(parties)
  switch (track) {
    case "antrag":
      if (p) return { de: `Antrag von ${p}`, en: `Motion by ${p}` }
      return k.includes("interfraktion") || k.includes("gemeinsam")
        ? { de: "Antrag mehrerer Fraktionen", en: "Cross-party motion" }
        : { de: "Antrag einer Fraktion", en: "Motion by a party group" }
    case "eingabe":
      return { de: "Anliegen von Bürger:innen", en: "Citizens' request" }
    case "frage":
      if (k.startsWith("große")) return p ? { de: `Große Anfrage von ${p}`, en: `Major question by ${p}` } : { de: "Große Anfrage einer Fraktion", en: "Major question by a party group" }
      if (k.startsWith("auskunft")) return { de: "Frage der Bezirksversammlung", en: "Question by the district council" }
      return p ? { de: `Frage aus der ${p}-Fraktion`, en: `Question from ${p}` } : { de: "Frage einer oder eines Abgeordneten", en: "Question by a council member" }
    case "antwort":
      return { de: "Antwort vom Amt", en: "Reply from the office" }
    case "empfehlung":
      return { de: "Empfehlung aus einem Ausschuss", en: "Committee recommendation" }
    case "vorlage":
      return { de: "Vorlage vom Bezirksamt", en: "Proposal by the district office" }
    case "info":
      return k.includes("vorsitz") ? { de: "Info von der Vorsitzenden", en: "Update from the chair" } : { de: "Info vom Amt", en: "Update from the office" }
    default:
      return null
  }
}

/**
 * The paper's timeline. Only the step this paper documents is "now"; everything after it is "later"
 * and phrased as what can happen, never as what will. Steps before it are left out unless the
 * paper itself implies them (a reply implies the question).
 */
function timelineOf(track: Track | null, date: string | undefined, bezirk: string | null): TimelineStep[] | undefined {
  const on = date ? formatDate(date) : null
  const bv: Localized = { de: `Bezirksversammlung${bezirk ? ` ${bezirk}` : ""}`, en: `District council${bezirk ? ` ${bezirk}` : ""}` }
  const decide: TimelineStep = { label: { de: "Entschieden", en: "Decided" }, text: { de: `Die ${bv.de} stimmt ab.`, en: `The ${bv.en.toLowerCase()} votes.` }, state: "later" }
  const doIt: TimelineStep = { label: { de: "Wird umgesetzt", en: "Being carried out" }, text: { de: "Nur wenn angenommen.", en: "Only if passed." }, state: "later" }
  switch (track) {
    case "frage":
      return [
        { label: { de: "Frage gestellt", en: "Question asked" }, text: on ? { de: `Am ${on.de}`, en: `On ${on.en}` } : undefined, state: "now" },
        { label: { de: "Antwort", en: "Answer" }, text: { de: "Das Amt antwortet schriftlich, die Antwort wird öffentlich.", en: "The office answers in writing; the answer is public." }, state: "later" },
      ]
    case "antwort":
      return [
        { label: { de: "Frage gestellt", en: "Question asked" }, state: "done" },
        { label: { de: "Beantwortet", en: "Answered" }, text: on ? { de: `Am ${on.de}`, en: `On ${on.en}` } : undefined, state: "now" },
      ]
    case "antrag":
    case "eingabe":
      return [
        { label: { de: "Gefordert", en: "Requested" }, text: on ? { de: `Eingebracht am ${on.de}`, en: `Submitted on ${on.en}` } : undefined, state: "now" },
        { label: { de: "In Beratung", en: "Under discussion" }, text: { de: "Kann folgen: Beratung in einem Ausschuss.", en: "May follow: discussion in a committee." }, state: "later" },
        decide,
        doIt,
      ]
    case "empfehlung":
    case "vorlage":
      return [
        { label: { de: "In Beratung", en: "Under discussion" }, text: on ? { de: `Vorgelegt am ${on.de}`, en: `Tabled on ${on.en}` } : undefined, state: "now" },
        decide,
        doIt,
      ]
    default:
      return undefined
  }
}

/** Finds a street named in a text, within a Bezirk. Passed in by the app (the street register lives in the area domain). */
export type Locate = (text: string | null | undefined, bezirk: string | null) => { name: string; lat: number; lon: number } | null

export function toListItem(
  r: Row,
  why: "street" | "stadtteil" | "bezirk",
  ctx: { street: string; stadtteil: string | null },
  aiKinds: KindMap = new Map(),
  locate?: Locate
): ListItem {
  // The official title names the place more reliably than the excerpt, so it goes first.
  const place = locate ? (locate(r.title, r.bezirk) ?? locate(r.excerpt, r.bezirk)) : null
  const k = kindOf(r.kind, aiKinds)
  const kind: Localized = k?.label ?? same(r.kind ?? "Drucksache")
  const date = r.publishedAt?.toISOString().slice(0, 10)
  const track = trackOf(r.kind)
  const step = track ? STEP_OF[track] : undefined
  const who = whoOf(track, r.kind, partiesOf(r.title, r.excerpt))
  const topics = topicsOf(r.short?.de, r.title, r.excerpt, r.about?.de)
  const answers = track === "frage" || track === "antwort"
  const decider: Localized = answers
    ? { de: "Bezirksamt oder Fachbehörde", en: "District office or state authority" }
    : { de: `Bezirksversammlung${r.bezirk ? ` ${r.bezirk}` : ""}`, en: `District council${r.bezirk ? ` ${r.bezirk}` : ""}` }
  const whyLabel: Localized =
    why === "street"
      ? { de: `Erwähnt deine Straße (${ctx.street})`, en: `Mentions your street (${ctx.street})` }
      : why === "stadtteil"
        ? { de: `Betrifft deinen Stadtteil (${ctx.stadtteil})`, en: `About your neighbourhood (${ctx.stadtteil})` }
        : { de: "Aus deinem Bezirk", en: "From your district" }
  const facts: DetailView["facts"] = [
    ...(who ? [{ label: { de: "Wer hat's eingebracht?", en: "Who brought it in?" }, value: who }] : []),
    ...(track && track !== "info" ? [{ label: answers ? { de: "Wer antwortet?", en: "Who answers?" } : { de: "Wer entscheidet?", en: "Who decides?" }, value: decider }] : []),
    { label: { de: "Art", en: "Type" }, value: kind },
    ...(k ? [{ label: { de: "Was ist das?", en: "What is this?" }, value: k.explain }] : []),
    ...(r.kind && k && k.label.de !== r.kind ? [{ label: { de: "Offizielle Bezeichnung", en: "Official type" }, value: same(r.kind) }] : []),
    ...(r.number ? [{ label: { de: "Nummer im Bezirk", en: "District number" }, value: same(r.number) }] : []),
    ...(date ? [{ label: { de: "Wann?", en: "When?" }, value: formatDate(date) }] : []),
    { label: { de: "Warum du das siehst", en: "Why you see this" }, value: whyLabel },
    ...(place
      ? [{ label: { de: "Wo auf der Karte?", en: "Where on the map?" }, value: { de: `${place.name}, im Text genannt. Der Punkt liegt in der Mitte der Straße.`, en: `${place.name}, named in the text. The pin sits in the middle of the street.` } }]
      : []),
    ...(r.short ? [{ label: { de: "Offizieller Titel", en: "Official title" }, value: same(r.title) }] : []),
  ]
  const view: DetailView = {
    ref: { domain: "decisions", id: r.id },
    kind: { de: `Bezirksversammlung${r.bezirk ? ` ${r.bezirk}` : ""}`, en: `District council${r.bezirk ? ` ${r.bezirk}` : ""}` },
    title: r.short?.de ?? r.title,
    status: { label: kind, tone: r.kind === "Antrag" ? "open" : "neutral" },
    topics,
    timeline: withNowSource(timelineOf(track, date, r.bezirk), { domain: "decisions", id: r.id }),
    // Until the plain-language draft exists, the feed excerpt in whole sentences (it often ends mid-word).
    about: r.about ?? (r.excerpt ? same(wholeSentences(r.excerpt)) : undefined),
    // Only for papers that ask for or discuss something; drafted under a step-specific rule.
    forYou: r.forYou && forYouLabelOf(step) ? r.forYou : undefined,
    forYouLabel: r.forYou ? forYouLabelOf(step) : undefined,
    aiDraft: (Boolean(r.about) && !r.reviewed) || undefined,
    facts,
    officialLink: { url: r.id, owner: "portal", pdf: false },
    sources: [{ url: "https://bv-hh.de", fetchedAt: "", licence: "bv-hh.de (open source), Originaldokumente: Bezirksversammlung" }],
  }
  return {
    id: r.id,
    view,
    short: r.short ?? same(r.title),
    step,
    topics,
    point: place ? { lat: place.lat, lon: place.lon } : undefined,
    sub: {
      de: [who?.de, date ? formatDate(date).de : null, why === "street" ? "deine Straße" : null].filter(Boolean).join(" · "),
      en: [who?.en, date ? formatDate(date).en : null, why === "street" ? "your street" : null].filter(Boolean).join(" · "),
    },
    scope: why === "bezirk" ? "bezirk" : "near",
    date,
  }
}

/** Which shared load a key belongs to, so an import can drop exactly what it changed. */
export type ShareTag = "papers" | "matters" | "meetings" | "kinds"

/**
 * How the app shares loads between visitors (a cache). Without one, every call reads the database,
 * as before: scripts, tests and the nightly job need nothing.
 */
export type Share = {
  get: <T>(key: string, tag: ShareTag, load: () => Promise<T>) => Promise<T>
  expire: (tags: ShareTag[]) => Promise<void>
}
const DIRECT: Share = { get: (_k, _t, load) => load(), expire: async () => {} }

/** ORDER BY published_at DESC, as Postgres does it: papers without a date first, then newest first. */
function newestFirst(a: Row, b: Row): number {
  const x = a.publishedAt?.getTime(), y = b.publishedAt?.getTime()
  if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? -1 : 1
  return y - x
}

/** The other papers of the matters these papers belong to, from the same Bezirke (a reply that names no street). */
function siblingsOf(rows: Row[]): Promise<Row[]> {
  const roots = [...new Set(rows.filter((r) => r.number).map((r) => rootOf(r.number!)))]
  const bezirke = [...new Set(rows.map((r) => r.bezirk).filter((b): b is string => Boolean(b)))]
  if (!roots.length || !bezirke.length) return Promise.resolve([])
  return db()
    .select()
    .from(papers)
    .where(and(inArray(sql`regexp_replace(${papers.number}, '(\\.[0-9]+)+$', '')`, roots), inArray(papers.bezirk, bezirke)))
    .limit(600)
}

/**
 * Papers for the Projekte screen. "In der Nähe" = your Stadtteil + your street;
 * "Mein Bezirk" adds the whole district feed. Feeds older than an hour are refreshed first.
 */
export async function papersFor(opts: {
  scope: Scope
  bezirk: string
  stadtteil: string | null
  street: string
  locate?: Locate
  /** Is this street or Stadtteil a real one? Asked before a feed is loaded for the first time. */
  known?: (k: FeedKey) => Promise<boolean>
  /** Runs work after the response (Next's after()); old feeds are then refreshed there instead of on the request. */
  later?: (run: () => Promise<unknown>) => void
  /** Shares the Bezirk's papers between visitors; only what names this street or Stadtteil is read per visitor. */
  share?: Share
}): Promise<ListItem[]> {
  const share = opts.share ?? DIRECT
  // Scopes build on each other: Bezirk = nearby + whole Bezirk, Hamburg = all of that + every Bezirk.
  // No street when only a Bezirk was picked: then only the Bezirk feed.
  const keys: FeedKey[] = opts.street ? [{ kind: "street", value: opts.street }] : []
  if (opts.stadtteil) keys.push({ kind: "quarter", value: opts.stadtteil })
  if (opts.scope === "bezirk") keys.push({ kind: "bezirk", value: opts.bezirk })
  if (opts.scope === "city") for (const b of BEZIRKE) keys.push({ kind: "bezirk", value: b })
  // The type labels don't depend on the feeds, so they load while the feeds are checked.
  const [labelRows, fetched] = await Promise.all([
    share.get("decisions:kinds", "kinds", () => db().select().from(kindLabels)),
    ensureFresh(keys, opts.later, opts.known).catch(() => 0),
  ])
  // A feed that never loaded was just fetched: what is shared is out of date for everyone.
  if (fetched) await share.expire(["papers"])

  const nearCond = sql`(${opts.street} = any(${papers.streets}) or ${opts.stadtteil ?? ""} = any(${papers.stadtteile}))`
  const personal = Boolean(opts.street || opts.stadtteil)
  // The newest 600 that the scope covers. The Bezirk's (or the city's) are the same for every visitor and
  // shared; papers from other Bezirke that name this street or Stadtteil are the only per-visitor read.
  const baseKey = opts.scope === "city" ? "papers:city" : `papers:bezirk:${opts.bezirk}`
  let rows: Row[]
  let shareable = false
  if (opts.scope === "near") {
    rows = await db().select().from(papers).where(nearCond).orderBy(desc(papers.publishedAt)).limit(600)
  } else {
    const base = await share.get(baseKey, "papers", () =>
      opts.scope === "city"
        ? db().select().from(papers).orderBy(desc(papers.publishedAt)).limit(600)
        : db().select().from(papers).where(eq(papers.bezirk, opts.bezirk)).orderBy(desc(papers.publishedAt)).limit(600)
    )
    const extras =
      opts.scope === "bezirk" && personal
        ? await db()
            .select()
            .from(papers)
            .where(and(nearCond, sql`${papers.bezirk} is distinct from ${opts.bezirk}`))
            .orderBy(desc(papers.publishedAt))
            .limit(600)
        : []
    rows = extras.length ? [...base, ...extras].sort(newestFirst).slice(0, 600) : base
    shareable = !extras.length
  }
  const aiKinds: KindMap = new Map(labelRows.map((k) => [k.kind, { label: k.label, explain: k.explain }]))
  // Complete each matter: its other papers may not name the street or Stadtteil (a reply from the police).
  const have = new Set(rows.map((r) => r.id))
  const siblings = shareable ? await share.get(`${baseKey}:siblings`, "papers", () => siblingsOf(rows)) : await siblingsOf(rows)
  const ownRoots = new Set(rows.filter((r) => r.number).map((r) => `${r.bezirk}|${rootOf(r.number!)}`))
  const all = [...rows, ...siblings.filter((s) => !have.has(s.id) && s.number && ownRoots.has(`${s.bezirk}|${rootOf(s.number)}`))]

  const ctx = { street: opts.street, stadtteil: opts.stadtteil }
  const itemOf = (r: Row) => {
    const why = r.streets.includes(opts.street) ? "street" : opts.stadtteil && r.stadtteile.includes(opts.stadtteil) ? "stadtteil" : "bezirk"
    return toListItem(r, why, ctx, aiKinds, opts.locate)
  }
  const groups = groupPapers(all)
  const related = relatedOf(groups)
  const inGroups = new Set([...new Set(all.map((r) => r.bezirk).filter((b): b is string => Boolean(b)))])
  // AI drafts per matter, where one passed the guide's checks (decisions.matters); the next meetings per Bezirk.
  const [drafts, upcoming] = await Promise.all([
    share
      .get("decisions:matters", "matters", allMatters)
      .then((ms) => {
        const leads = new Set(groups.map((g) => leadOf(g).id))
        return new Map(ms.filter((m) => leads.has(m.id)).map((m) => [m.id, m]))
      })
      .catch(() => new Map<string, MatterRow>()),
    share
      .get("decisions:meetings", "meetings", () => upcomingMeetings([...BEZIRKE]))
      .then((ms) => ms.filter((m) => m.bezirk && inGroups.has(m.bezirk)))
      .catch(() => []),
  ])
  return groups
    .map((g) => {
      const item = mergeVorgang(g, g.map(itemOf), related.get(g), drafts.get(leadOf(g).id))
      // Spread: a single-paper matter shares its view object with the paper's list item.
      return {
        ...item,
        view: { ...item.view, contacts: contactsOf(g, { title: item.view.title, status: item.view.status?.label, meetings: upcoming }), follow: { count: eventsIn(g) } },
      }
    })
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/**
 * Motions and questions per faction and topic in one Bezirk, for the Parteien screen.
 * Counts what is stored for the Bezirk feed, at most the last 12 months.
 */
export async function bezirkActivity(bezirk: string): Promise<BezirkActivity & { programmes: Record<string, { url: string; note?: "city" | "overview" } | null> }> {
  await ensureFresh([{ kind: "bezirk", value: bezirk }]).catch(() => {})
  const rows = await db()
    .select()
    .from(papers)
    .where(sql`${papers.bezirk} = ${bezirk} and ${papers.publishedAt} > now() - interval '12 months'`)
    .orderBy(desc(papers.publishedAt))
    .limit(3000)
  const aiKinds: KindMap = new Map((await db().select().from(kindLabels)).map((k) => [k.kind, { label: k.label, explain: k.explain }]))
  const ctx = { street: "", stadtteil: null }
  const a = tallyActivity(rows, (r) => toListItem(r, "bezirk", ctx, aiKinds))
  return { ...a, programmes: Object.fromEntries(a.parties.map((p) => [p, programmeFor(p, bezirk)])) }
}

/** Motions per topic in the Bezirk over the last 12 months, each paper once (see motionCounts). */
export async function bezirkMotions(bezirk: string): Promise<Partial<Record<TopicKey, number>>> {
  await ensureFresh([{ kind: "bezirk", value: bezirk }]).catch(() => {})
  const rows = await db()
    .select()
    .from(papers)
    .where(sql`${papers.bezirk} = ${bezirk} and ${papers.publishedAt} > now() - interval '12 months'`)
    .limit(3000)
  return motionCounts(rows)
}
