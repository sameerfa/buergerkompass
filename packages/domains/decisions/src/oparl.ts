import { plausibleDate } from "@workspace/shared-kernel"

/**
 * Council papers in the shape of the OParl standard (https://oparl.org, spec 1.1, object "Paper").
 *
 * Every source (bv-hh RSS today, an OParl API once Hamburg's new council system offers one) is turned
 * into an IncomingPaper first, and only toRow() turns that into a decisions.papers row. Switching
 * sources then means writing one new reader, not touching the table, the drafts or the screens.
 */

/** The slice of an OParl 1.1 Paper that Bürgerkompass uses. Field names as in the spec. */
export type OParlPaper = {
  /** API URL of the paper. */
  id: string
  /** Title. */
  name: string
  /** Paper number, e.g. "23-1344" (Drucksachen-Nr.). */
  reference?: string | null
  /** Paper type as the council system names it, e.g. "Antrag" (Drucksachenart). */
  paperType?: string | null
  /** Day of the paper, YYYY-MM-DD. */
  date?: string | null
  /**
   * Full ISO timestamp, preferred over `date` when set. bv-hh fills it from its feed time. The OParl
   * reader leaves it out: in council systems it is often the date a record was migrated, not the paper's.
   */
  created?: string | null
  /** Human-readable page of the paper. */
  web?: string | null
  /** API URL of the council (Body) the paper belongs to. */
  body?: string | null
}

/** A paper plus what OParl doesn't carry directly. */
export type IncomingPaper = {
  paper: OParlPaper
  /** Bezirk name. OParl only gives a Body URL; the reader resolves it to the name. */
  bezirk: string | null
  /** Short text shown until a plain-language draft exists. bv-hh: the RSS description. */
  excerpt: string | null
}

/** The decisions.papers columns a source fills; tags, drafts and review flags are set elsewhere. */
export function toRow(x: IncomingPaper) {
  const p = x.paper
  const when = p.created ?? p.date
  return {
    // The id doubles as the "official link" users open, so it has to be a web page, not an API URL.
    id: p.web ?? p.id,
    number: p.reference ?? null,
    title: p.name,
    kind: p.paperType ?? null,
    bezirk: x.bezirk,
    excerpt: x.excerpt,
    publishedAt: plausibleDate(when),
  }
}

type Keyed = { id: string; bezirk: string | null; number: string | null; title: string }

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim()
const hostOf = (url: string) => {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

/** Same Bezirk, paper number and title = the same paper. The title guards against an original and its adopted version sharing a number. */
function paperKey(r: Keyed): string | null {
  return r.bezirk && r.number ? [r.bezirk, r.number, r.title].map(norm).join("|") : null
}

/**
 * When a new source delivers a paper already stored from another source (bv-hh today), the incoming row takes
 * the stored id, so the paper keeps its drafts, tags and links instead of showing up twice. Only exactly one
 * match from a different host counts; anything less certain stays a separate row (a duplicate beats a wrong merge).
 */
export function reuseStoredIds<T extends Keyed>(incoming: T[], stored: Keyed[]): T[] {
  const own = new Set(stored.map((s) => s.id))
  const byKey = new Map<string, string[]>()
  for (const s of stored) {
    const k = paperKey(s)
    if (k) byKey.set(k, [...(byKey.get(k) ?? []), s.id])
  }
  return incoming.map((r) => {
    const k = paperKey(r)
    if (!k || own.has(r.id)) return r
    const hits = (byKey.get(k) ?? []).filter((id) => hostOf(id) !== hostOf(r.id))
    return hits.length === 1 ? { ...r, id: hits[0]! } : r
  })
}

/** Reads one Paper object from an OParl API. Null when it lacks an id or a name, or is marked deleted. */
export function fromOParlJson(json: unknown, bezirk: string | null): IncomingPaper | null {
  if (!json || typeof json !== "object") return null
  const o = json as Record<string, unknown>
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null)
  const id = str(o.id)
  const name = str(o.name)
  if (!id || !name || o.deleted === true) return null
  return {
    paper: {
      id,
      name,
      reference: str(o.reference),
      paperType: str(o.paperType),
      date: str(o.date),
      web: str(o.web),
      body: str(o.body),
    },
    bezirk,
    excerpt: null,
  }
}
