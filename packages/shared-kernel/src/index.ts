// Shared kernel (PRD → Domain split → Kernel contracts).
// Every domain speaks these types; nothing else is shared between domains.

export type AreaKeyKind =
  | "bezirk"
  | "stadtteil"
  | "wk_bu"
  | "wk_bt"
  | "wk_bv"
  | "pk"
  | "school"
  | "finanzamt"

export type AreaKey = { kind: AreaKeyKind; id: string }

/** Computed by Area from geometry; inclusive filter. */
export type Scope = "near" | "bezirk" | "city"

/** Owned by Projects. */
export type Stage = "planned" | "underway" | "done"

export { TOPICS, TOPIC_LABEL, topicsOf, type TopicKey } from "./topics"
import type { TopicKey } from "./topics"

/**
 * Where something stands, for the Projekte filter. Questions are their own track ("fragen"), not a step
 * towards a decision. "entschieden" is only set from a document that records a decision.
 */
export type Step = "fragen" | "gefordert" | "beratung" | "entschieden" | "umsetzung" | "fertig"

/**
 * Heading for "what it means for you", honest about the step: a motion is only a wish,
 * a decision is not yet built, a finished project has changed something. None for questions.
 */
export function forYouLabelOf(step: Step | undefined): Localized | undefined {
  switch (step) {
    case "gefordert":
    case "beratung":
      return { de: "Was das für dich heißen würde", en: "What it would mean for you" }
    case "entschieden":
      return { de: "Was sich für dich ändern soll", en: "What is meant to change for you" }
    case "umsetzung":
      return { de: "Für dich", en: "For you" }
    case "fertig":
      return { de: "Was sich für dich geändert hat", en: "What has changed for you" }
    default:
      return undefined
  }
}

/**
 * One step of the sheet's "Wo steht das?" timeline. A step is "done"/"now" only when a document backs it.
 * `source` names that document, so the sheet can open it (the server looks up the URL; the client never sends one).
 */
export type TimelineStep = { label: Localized; text?: Localized; state: "done" | "now" | "later"; source?: Ref }

/** The document behind the "now" step: for timelines where one item is one document. */
export function withNowSource(steps: TimelineStep[] | undefined, source: Ref): TimelineStep[] | undefined {
  return steps?.map((s) => (s.state === "now" && !s.source ? { ...s, source } : s))
}

export type SourceRef = { url: string; fetchedAt: string; licence?: string }

export type Localized = { de: string; en: string }

export type Lang = keyof Localized

export type Domain =
  | "parliament"
  | "projects"
  | "funding"
  | "decisions"
  | "participation"
  | "representation"

export type Ref = { domain: Domain; id: string }

export type StatusTone = "active" | "open" | "ending" | "neutral"

export type Vote = "y" | "n" | "a"

/** One vote, or one part of a vote taken in parts. A faction the protocol doesn't name has vote null. */
export type VotePart = { label?: Localized; result: Localized; votes: { name: string; vote: Vote | null }[] }

export type VoteBlock = {
  /** "Angenommen · Antrag von SPD und GRÜNE" */
  result: Localized
  parts: VotePart[]
  /** Single members the protocol names ("Abg. Risch: dafür"). */
  members?: Localized
}

/**
 * "Wen kann ich dazu fragen?" (These 12): who decides, which council dealt with it, whether your own
 * Bürgerschaft MPs are the right people to ask, and a reference to send along. Built from data, no AI.
 */
export type ContactBlock = {
  decides?: { who: Localized; note?: Localized }
  council?: {
    name: string
    committee?: string
    /** ISO date of the last meeting that dealt with it. */
    last?: string
    calendar: string
    /** The next public meeting: on whose agenda the matter is, or else of the committee that last dealt with it. */
    next?: { date: string; time?: string; body: string; place?: string; url: string; onAgenda: boolean }
  }
  /** Show the MPs of the user's Wahlkreis (the sheet loads them): when a state authority or the Bürgerschaft decides. */
  askMps?: boolean
  /** Plain text to copy into an email or letter. */
  reference: string
}

/** The bottom sheet contract: every domain maps its items to this, the UI renders only this. */
export type DetailView = {
  ref: Ref
  /** e.g. "Bebauungsplan · Hamm 3", "Zuschuss aus Steuergeld" */
  kind: Localized
  /** The title as stored (German); `heading` is the one to show. */
  title: string
  /** The friendly title in both languages, set from the list item the sheet opens from (viewOf). */
  heading?: Localized
  /** Set by the list that opens the sheet (ListItem.stage), so the sheet can show the stage steps. */
  stage?: Stage
  /** Topic(s), assigned by keyword rules (topicsOf). */
  topics?: TopicKey[]
  /** The item's real path so far, step by step. Replaces the generic stage steps when present. */
  timeline?: TimelineStep[]
  status?: { label: Localized; tone: StatusTone }
  /** ISO day of the last thing that happened ("zuletzt am …"); set by the list that opens the sheet (ListItem.date). */
  date?: string
  /** Roadworks: first and last day (ISO), for "Wie lange noch?". */
  period?: { from?: string; to?: string }
  /** Funding adds this to Projects items, never a stage. */
  badges?: ("grant" | "near")[]
  /** Editorial plain-language text. */
  about?: Localized
  /** Only when data supports it (display open, survey live). */
  forYou?: Localized
  /** Heading for forYou, phrased for the item's step ("Was das für dich heißen würde"). Defaults to "Für dich". */
  forYouLabel?: Localized
  /** Live participation only: rendered at the top of the sheet. */
  action?: { label: Localized; url: string }
  /** Bürgerschaft decisions: how each faction voted, as the protocol records it. */
  votes?: VoteBlock
  /** "Wie geht es weiter?": what happens after a decision. */
  next?: Localized
  /** "Mehr dazu", folded under "Worum geht's?": details from the papers (who, what exactly, why, when decided). */
  more?: Localized
  /** "Wen kann ich dazu fragen?" */
  contacts?: ContactBlock
  /** Where the matter stands on the four-step bar; set by the list that opens the sheet. */
  step?: Step
  /** Matters that can be followed on the device ("Beobachten"): papers in the matter now. */
  follow?: { count: number }
  /** Labels phrased as plain questions. */
  facts: { label: Localized; value: Localized }[]
  /** True when about/forYou/short are an unreviewed AI draft: the sheet labels it "automatisch zusammengefasst". */
  aiDraft?: boolean
  /** Rendered last. */
  officialLink?: { url: string; owner: "city" | "official" | "portal" | "wikipedia"; pdf: boolean }
  sources: SourceRef[]
  /**
   * Set on the slim copy a card carries (home overview): only what the card shows. The sheet loads the
   * full view when it opens, from the list of this scope.
   */
  partial?: Scope
}

/** "In der Nähe" radius in metres (MVP: 1.5 km around the ~100 m rounded point). */
export const NEAR_RADIUS_M = 1500

/** Rounds a coordinate to ~100 m (3 decimals); the result is also the CDN cache key (ADR-004). */
export function roundPoint(lat: number, lon: number): { lat: number; lon: number } {
  return { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 }
}

export function t(text: Localized, lang: Lang): string {
  return text[lang]
}

export const BEZIRKE = [
  "Hamburg-Mitte",
  "Altona",
  "Eimsbüttel",
  "Hamburg-Nord",
  "Wandsbek",
  "Bergedorf",
  "Harburg",
] as const

export type Bezirk = (typeof BEZIRKE)[number]

/** The Bezirksversammlung's own page on hamburg.de. */
export const COUNCIL_PAGES: Record<string, string> = {
  "Hamburg-Mitte": "https://www.hamburg.de/politik-und-verwaltung/bezirke/mitte/bezirksversammlung",
  Altona: "https://www.hamburg.de/politik-und-verwaltung/bezirke/altona/bezirksversammlung",
  Eimsbüttel: "https://www.hamburg.de/politik-und-verwaltung/bezirke/bezirksamt-eimsbuettel/bezirksversammlung",
  "Hamburg-Nord": "https://www.hamburg.de/politik-und-verwaltung/bezirke/hamburg-nord/bezirksversammlung",
  Wandsbek: "https://www.hamburg.de/politik-und-verwaltung/bezirke/wandsbek/bezirksversammlung-wandsbek",
  Bergedorf: "https://www.hamburg.de/politik-und-verwaltung/bezirke/bergedorf/bezirksversammlung",
  Harburg: "https://www.hamburg.de/politik-und-verwaltung/bezirke/harburg/bezirksversammlung",
}

/** Where each Bezirksamt sits: the map's centre when someone picks only a Bezirk, no address. */
export const BEZIRK_CENTER: Record<Bezirk, { lat: number; lon: number }> = {
  "Hamburg-Mitte": { lat: 53.5556, lon: 9.9838 },
  Altona: { lat: 53.5497, lon: 9.9354 },
  "Eimsbüttel": { lat: 53.5772, lon: 9.9762 },
  "Hamburg-Nord": { lat: 53.5876, lon: 10.0218 },
  Wandsbek: { lat: 53.5714, lon: 10.084 },
  Bergedorf: { lat: 53.487, lon: 10.218 },
  Harburg: { lat: 53.4605, lon: 9.9832 },
}

/**
 * A Bezirk without an address (onboarding: "oder nur deinen Bezirk"). No street, so nothing is "near you",
 * there are no distances and no Wahlkreis; screens show the whole Bezirk instead.
 */
export function districtArea(bezirk: Bezirk): AreaInfo {
  const c = BEZIRK_CENTER[bezirk]
  return {
    label: bezirk,
    street: "",
    postcode: null,
    stadtteil: null,
    bezirk,
    lat: c.lat,
    lon: c.lon,
    wkBu: null,
    wkBt: null,
    wkBv: null,
    pk: null,
    school: null,
    finanzamt: null,
    amtsgericht: null,
  }
}

/** True when the area is a Bezirk picked without an address (see districtArea). */
export const isDistrictOnly = (a: AreaInfo) => a.street === ""

/** "Hamburg-Mitte" → "hamburg-mitte", "Eimsbüttel" → "eimsbuettel" (the slug bv-hh.de uses). */
export function bezirkSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
}

/**
 * What the phone keeps after onboarding (localStorage). The house number never leaves the
 * device after the one lookup; screens send only the rounded point and these keys.
 */
export type AreaInfo = {
  /** "Osterstraße 24", shown in Profil only; the Bezirk's name when only a Bezirk was picked. */
  label: string
  /** "" when only a Bezirk was picked (districtArea). */
  street: string
  postcode: string | null
  stadtteil: string | null
  bezirk: string
  lat: number
  lon: number
  wkBu: string | null
  wkBt: string | null
  wkBv: string | null
  pk: string | null
  school: string | null
  finanzamt: string | null
  amtsgericht: string | null
}

export function areaKeys(a: AreaInfo): AreaKey[] {
  const keys: AreaKey[] = [{ kind: "bezirk", id: a.bezirk }]
  if (a.stadtteil) keys.push({ kind: "stadtteil", id: a.stadtteil })
  if (a.wkBu) keys.push({ kind: "wk_bu", id: a.wkBu })
  if (a.wkBt) keys.push({ kind: "wk_bt", id: a.wkBt })
  if (a.wkBv) keys.push({ kind: "wk_bv", id: a.wkBv })
  if (a.pk) keys.push({ kind: "pk", id: a.pk })
  if (a.school) keys.push({ kind: "school", id: a.school })
  if (a.finanzamt) keys.push({ kind: "finanzamt", id: a.finanzamt })
  return keys
}

/** Metres between two WGS84 points (haversine), for display only. */
export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLon = toRad(b.lon - a.lon)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** "ca. 1,2 km" / "approx. 1.2 km"; under 1 km in 100 m steps. */
export function formatDistance(m: number): Localized {
  if (m < 950) {
    const r = Math.max(100, Math.round(m / 100) * 100)
    return { de: `ca. ${r} m`, en: `approx. ${r} m` }
  }
  const km = Math.round(m / 100) / 10
  return {
    de: `ca. ${km.toLocaleString("de-DE")} km`,
    en: `approx. ${km.toLocaleString("en-GB")} km`,
  }
}

/** The list-row projection of a DetailView plus what lists and the map need. */
/** Icons a list item can name itself, where no topic says what it is about (apps/web/components/item-icon.tsx draws them). */
export type IconName = "broken" | "unsure" | "search" | "complaint" | "idea" | "parliament"

export type ListItem = {
  id: string
  view: DetailView
  stage?: Stage
  /** Filter bucket on Projekte; undefined for updates (info from the office, reports). */
  step?: Step
  topics?: TopicKey[]
  /** Short friendly title for lists; falls back to view.title. */
  short?: Localized
  /** One sub-line under the title in lists. */
  sub?: Localized
  point?: { lat: number; lon: number }
  distanceM?: number
  scope: Scope
  /** ISO date used by the time filter (start of works, date of a paper...). */
  date?: string
  /** Running things always show, whatever the time filter says. */
  ongoing?: boolean
  /** Representation only: the MP's party, to mark "Partei einer deiner Abgeordneten". */
  party?: string | null
  /** Shown in front of the title, in place of a figure. */
  icon?: IconName
}

/** The view a list item opens, with what only the item knows: stage, topics, step and the title in both languages. */
export function viewOf(i: ListItem): DetailView {
  const v = i.view
  return { ...v, stage: v.stage ?? i.stage, topics: v.topics ?? i.topics, step: v.step ?? i.step, date: v.date ?? i.date, heading: v.heading ?? i.short }
}

export type NextUp = { date: string; text: Localized; ref: string }

/** "2026-12-04" → { de: "4. Dez. 2026", en: "4 Dec 2026" }; style "month" → "Dez. 2026". Dates are Hamburg-local calendar dates. */
export function formatDate(iso: string, style: "day" | "month" | "dayShort" = "day"): Localized {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`)
  const opts: Intl.DateTimeFormatOptions =
    style === "month"
      ? { month: "short", year: "numeric", timeZone: "Europe/Berlin" }
      : style === "dayShort"
        ? { day: "numeric", month: "short", timeZone: "Europe/Berlin" }
        : { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Berlin" }
  return { de: d.toLocaleDateString("de-DE", opts), en: d.toLocaleDateString("en-GB", opts) }
}

export function same(text: string): Localized {
  return { de: text, en: text }
}

export function todayIso(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })
}

export function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/**
 * Feeds often cut text mid-word ("…angewiesen worden, b..."). Show whole sentences instead: drop the
 * trailing ellipsis and cut back to the last full sentence. If there is none worth keeping, end at a
 * word with a clean "…".
 */
/** Abbreviations in council texts that end in a period but never end a sentence ("Drs.", "Nr.", "ggf."). */
const ABBREVIATION = /(?<!\p{L})(drs|nr|str|bzw|ggf|ca|vgl|abs|ziff|abg|gem|inkl|evtl|hrsg|lt|usw|etc|bspw|sog|zzgl|max|min|tel|jh)\.$/iu

/** True when the text ends a real sentence: a word of 3+ letters before the mark, and not an abbreviation. */
function endsSentence(text: string): boolean {
  const t = text.replace(/["“”»)]$/, "")
  // "o. g." or "z. B." have single letters; "Drs." is a known abbreviation.
  return /[\p{L}\d)]{3,}[.!?]$/u.test(t) && !ABBREVIATION.test(t)
}

export function wholeSentences(text: string, minKeep = 40): string {
  const t = text.trim()
  const cut = /(\s*(\.\.\.|…|\[\.\.\.\]|\[…\]))\s*$/.test(t)
  const body = t.replace(/(\s*(\.\.\.|…|\[\.\.\.\]|\[…\]))+\s*$/, "").trimEnd()
  // An excerpt can stop right after an abbreviation ("… (Drs."): that is a cut, not an end.
  if (!cut && (/[!?:)"“”»]$/.test(body) || (body.endsWith(".") && endsSentence(body)))) return body
  let end = -1
  for (const m of body.matchAll(/[.!?](?=["“”»)]?(\s|$))/g)) if (endsSentence(body.slice(0, m.index! + 1))) end = m.index! + 1
  if (end >= minKeep) return body.slice(0, end)
  const word = body.replace(/\s+\S*$/, "").replace(/[\s(„"“]+$/, "")
  return `${word.length >= minKeep ? word : body}…`
}

/**
 * A date that can really belong to a current paper: valid, from 2000 on and not more than a year ahead.
 * bv-hh sends "01 Dec 0060" for old papers without a date; JavaScript reads that as 1960.
 */
export function plausibleDate(value: string | null | undefined, now: Date = new Date()): Date | null {
  if (!value) return null
  const d = new Date(value)
  if (isNaN(d.getTime())) return null
  if (d.getUTCFullYear() < 2000 || d.getTime() > now.getTime() + 366 * 86400000) return null
  return d
}
export * from "./text-rules"
