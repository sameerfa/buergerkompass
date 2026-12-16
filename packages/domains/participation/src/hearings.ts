// Formal participation with a deadline ("Fristen zum Mitreden"), read from two official sources:
//  - DiPlanBeteiligung Hamburg (BSW): every public participation on land-use plans, with dates and a map point.
//    The list page embeds its procedures as JSON (`var initialProcedures = JSON.parse('…')`).
//  - UVP-Verbundportal der Länder: projects with an environmental impact assessment (U5, A26 …), via its
//    OpenSearch interface (RSS + InGrid detail XML). The display period ("phase1") is in the data; the deadline
//    for objections often runs a little longer and is only in the official notice, so we never guess it.
// Pure parsers; fetching and storing is in ingest.ts.

import { BEZIRKE } from "@workspace/shared-kernel"
import { planKey } from "@workspace/shared-kernel/text-rules"

export const DIPLAN_URL = "https://hh.beteiligung.diplanung.de"
export const UVP_URL =
  "https://www.uvp-verbund.de/interface-opensearch/query?q=partner:hh+datatype:default+ranking:date&ingrid=1&detail=1&h=100"

export type HearingKind =
  /** Draft plan open for comments (BauGB § 3 Abs. 2). */
  | "auslegung"
  /** Early public discussion of a plan, an event (BauGB § 3 Abs. 1). */
  | "plandiskussion"
  /** Plan approval for a major project: documents on display, then objections (UVPG, VwVfG § 73). */
  | "planfeststellung"

export type Hearing = {
  /** "diplan:<procedure id>", "uvp:<docuuid>" or "anzeiger:<year>-<issue>-<page>-<key>". */
  id: string
  source: "diplan" | "uvp" | "anzeiger"
  kind: HearingKind
  title: string
  /** Official text, shown as published. */
  about: string | null
  startsAt: Date | null
  endsAt: Date | null
  responsible: string | null
  link: string
  /** UVP: the official notice (Bekanntmachung), if the authority attached it. */
  notice: string | null
  /** UVP: date of the public hearing (Erörterungstermin); Plandiskussion: date and time of the event. */
  hearingAt: Date | null
  /** Plandiskussion: where it takes place. */
  place: string | null
  /** Plan name for matching across sources ("lohbruegge94"), from shared text rules. */
  planKey: string | null
  /** Planfeststellung: last day for objections, from the official notice. */
  objectionUntil: Date | null
  bezirk: string | null
  lat: number | null
  lon: number | null
  /** UVP: area of the project [minLon, minLat, maxLon, maxLat]. */
  bbox: [number, number, number, number] | null
}

/** Undo one layer of JavaScript string escapes ('"', '\\', '\/'). */
function jsUnescape(s: string): string {
  return s.replace(/\\(u[0-9A-Fa-f]{4}|x[0-9A-Fa-f]{2}|.)/g, (_, e: string) => {
    if (e[0] === "u" || e[0] === "x") return String.fromCharCode(parseInt(e.slice(1), 16))
    if (e === "n") return "\n"
    if (e === "t") return "\t"
    return e
  })
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
}

/** HTML snippet → plain text, one paragraph per line. */
export function plainText(html: string | null | undefined): string | null {
  if (!html) return null
  const t = decodeEntities(
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/p>\s*/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .normalize("NFC")
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
  return t || null
}

/** "Bezirksamt Hamburg-Nord - Fachamt …" → "Hamburg-Nord". Senate authorities (BSW, BUKEA) → null. */
export function bezirkOf(org: string | null | undefined): string | null {
  if (!org) return null
  for (const b of BEZIRKE) if (new RegExp(`Bezirksamt\\s+${b}(?![\\p{L}-])`, "u").test(org)) return b
  return null
}

/** Web Mercator (EPSG:3857) → WGS84. */
function fromMercator(x: number, y: number): { lat: number; lon: number } {
  const R = 6378137
  return { lon: (x / R) * (180 / Math.PI), lat: (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * (180 / Math.PI) }
}

type DiplanProcedure = {
  id?: string
  name?: string
  externalName?: string
  externalDesc?: string
  orgaName?: string
  publicParticipationStartDate?: number
  publicParticipationEndDate?: number
  coordinate?: string
  settings?: { coordinate?: string }
  deleted?: boolean
}

/** The procedures the DiPlanBeteiligung start page lists (by default: those in participation now). */
export function parseDiplan(html: string, base = DIPLAN_URL): Hearing[] {
  const m = html.match(/initialProcedures\s*=\s*JSON\.parse\('((?:[^'\\]|\\.)*)'\)/)
  if (!m) throw new Error("DiPlanBeteiligung: procedure list not found (page layout changed?)")
  const list = JSON.parse(jsUnescape(m[1]!)) as DiplanProcedure[]
  const out: Hearing[] = []
  for (const p of list) {
    if (!p.id || p.deleted) continue
    const title = (p.externalName || p.name || "").normalize("NFC").trim()
    if (!title) continue
    const coord = (p.settings?.coordinate || p.coordinate || "").split(",").map(Number)
    const pt = coord.length === 2 && coord.every(Number.isFinite) ? fromMercator(coord[0]!, coord[1]!) : null
    const org = p.orgaName ? p.orgaName.normalize("NFC").replace(/\s+/g, " ").trim() : null
    out.push({
      id: `diplan:${p.id}`,
      source: "diplan",
      kind: "auslegung",
      title: prettyPlanName(title),
      about: plainText(p.externalDesc),
      startsAt: p.publicParticipationStartDate ? new Date(p.publicParticipationStartDate * 1000) : null,
      endsAt: p.publicParticipationEndDate ? new Date(p.publicParticipationEndDate * 1000) : null,
      responsible: org ? org.replace(/\s+IT-Service\s*\/\s*RS\s*\d+$/, "") : null,
      link: `${base}/verfahren/${p.id}/public/detail`,
      notice: null,
      hearingAt: null,
      place: null,
      planKey: planKey(title) || null,
      objectionUntil: null,
      bezirk: bezirkOf(org),
      lat: pt?.lat ?? null,
      lon: pt?.lon ?? null,
      bbox: null,
    })
  }
  return out
}

/** "Lohbrügge94" → "Lohbrügge 94" (plan names are entered without the space in some offices). */
export function prettyPlanName(s: string): string {
  return s.replace(/(\p{L})(\d+)$/u, "$1 $2")
}

function tag(xml: string, name: string): string | null {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`))
  return m ? decodeEntities(m[1]!.replace(/^<!\[CDATA\[|\]\]>$/g, "")).trim() : null
}

function date(s: string | null): Date | null {
  if (!s) return null
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

/** Hamburg projects from the UVP portal that have (had) a public display period. */
export function parseUvp(xml: string): Hearing[] {
  if (!/<rss[\s>]/.test(xml)) throw new Error("UVP portal: no RSS in the answer")
  const out: Hearing[] = []
  for (const raw of xml.split(/<item[\s>]/).slice(1)) {
    const item = raw.split("</item>")[0]!
    // The detail XML sits escaped inside <ingrid:details> in some answers; decode it once.
    const body = /&lt;steps&gt;/.test(item) ? decodeEntities(item) : item
    if (tag(body, "ingrid:partner") !== "hh") continue
    const uuid = tag(body, "ingrid:docuuid") ?? tag(body, "ingrid:docid")
    const title = tag(body, "title")
    if (!uuid || !title) continue

    // Display periods; the latest one counts (a project can be displayed again after changes).
    let from: Date | null = null
    let to: Date | null = null
    let notice: string | null = null
    for (const s of body.matchAll(/<step type="phase1">([\s\S]*?)<\/step>/g)) {
      const f = date(tag(s[1]!, "from"))
      if (!f || (from && f < from)) continue
      from = f
      to = date(tag(s[1]!, "to"))
      notice = null
      for (const d of s[1]!.matchAll(/<doc>([\s\S]*?)<\/doc>/g)) {
        const label = tag(d[1]!, "label") ?? ""
        if (/amtl|anz|bekanntmach/i.test(label)) {
          notice = tag(d[1]!, "link")
          break
        }
      }
    }
    if (!from) continue
    let hearingAt: Date | null = null
    for (const s of body.matchAll(/<step type="phase2">([\s\S]*?)<\/step>/g)) {
      const f = date(tag(s[1]!, "from"))
      if (f && (!hearingAt || f > hearingAt)) hearingAt = f
    }

    let bbox: Hearing["bbox"] = null
    const sv = tag(body, "spatialValue")
    const nums = sv?.match(/:\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/)
    if (nums) {
      const [a, b, c, d] = nums.slice(1, 5).map(Number) as [number, number, number, number]
      bbox = [Math.min(a, c), Math.min(b, d), Math.max(a, c), Math.max(b, d)]
    }
    const link = tag(body, "link") ?? `https://www.uvp-verbund.de/trefferanzeige?docuuid=${uuid}`
    out.push({
      id: `uvp:${uuid}`,
      source: "uvp",
      kind: "planfeststellung",
      title: title.replace(/\s+/g, " "),
      about: plainText(tag(body, "description")),
      startsAt: from,
      endsAt: to,
      responsible: tag(body, "ingrid:provider-name"),
      link: link.replace(/^https:\/\/uvp-verbund\.de/, "https://www.uvp-verbund.de"),
      notice,
      hearingAt,
      place: null,
      planKey: null,
      objectionUntil: null,
      bezirk: null,
      lat: bbox ? (bbox[1] + bbox[3]) / 2 : null,
      lon: bbox ? (bbox[0] + bbox[2]) / 2 : null,
      bbox,
    })
  }
  return out
}
