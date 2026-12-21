// What each Bezirk faction brought in, per topic. Pure: counts papers, no ranking, no judgement.
// Only papers that name their submitting faction count; a joint motion counts for every faction on it.
import { topicsOf, type ListItem, type TopicKey } from "@workspace/shared-kernel"

import { partiesOf, trackOf } from "./kinds"

export type ActivityRow = {
  id: string
  title: string
  kind: string | null
  excerpt: string | null
  publishedAt: Date | null
  short: { de: string } | null
  about: { de: string } | null
}

export type PartyActivity = { party: string; antraege: number; anfragen: number; items: ListItem[] }

export type BezirkActivity = {
  /** Oldest paper counted (ISO date); the window is "since then", at most 12 months. */
  since: string | null
  /** Every faction with at least one paper in the window, in a fixed order (Bürgerschaft order, then the rest). */
  parties: string[]
  /** Per topic one entry per faction above, zeros included, so every faction is shown the same way. */
  topics: Partial<Record<TopicKey, PartyActivity[]>>
}

/** Same order as the party cards on the page (seats in the Bürgerschaft), then factions only in the Bezirke. */
const ORDER = ["SPD", "CDU", "Grüne", "Linke", "AfD", "FDP", "Volt", "BSW"]
const ITEMS_MAX = 5
const YEAR_MS = 365 * 24 * 60 * 60 * 1000

export function tallyActivity<R extends ActivityRow>(
  rows: R[],
  toItem: (r: R) => ListItem,
  now: Date = new Date()
): BezirkActivity {
  const from = now.getTime() - YEAR_MS
  const counted: { r: R; parties: string[]; frage: boolean; topics: TopicKey[] }[] = []
  for (const r of rows) {
    if (!r.publishedAt || r.publishedAt.getTime() < from) continue
    const track = trackOf(r.kind)
    // Motions and questions only: citizens' requests and the office's answers aren't a faction's work.
    if (track !== "antrag" && track !== "frage") continue
    const parties = partiesOf(r.title, r.excerpt).filter((p) => ORDER.includes(p))
    if (!parties.length) continue
    counted.push({ r, parties, frage: track === "frage", topics: topicsOf(r.short?.de, r.title, r.excerpt, r.about?.de) })
  }
  counted.sort((a, b) => b.r.publishedAt!.getTime() - a.r.publishedAt!.getTime())

  const parties = ORDER.filter((p) => counted.some((c) => c.parties.includes(p)))
  const topics: BezirkActivity["topics"] = {}
  for (const c of counted) {
    for (const t of c.topics) {
      const list = (topics[t] ??= parties.map((party) => ({ party, antraege: 0, anfragen: 0, items: [] })))
      for (const p of c.parties) {
        const e = list.find((x) => x.party === p)!
        if (c.frage) e.anfragen++
        else e.antraege++
        if (e.items.length < ITEMS_MAX) e.items.push(toItem(c.r))
      }
    }
  }
  const oldest = counted[counted.length - 1]?.r.publishedAt
  return { since: oldest ? oldest.toISOString().slice(0, 10) : null, parties, topics }
}

/**
 * Motions per topic in one Bezirk, each paper once (unlike tallyActivity, where a joint motion counts
 * for every faction on it). Any submitter, citizens' requests excluded. For "Schätz mal" on Verstehen.
 */
export function motionCounts<R extends ActivityRow>(rows: R[], now: Date = new Date()): Partial<Record<TopicKey, number>> {
  const from = now.getTime() - YEAR_MS
  const out: Partial<Record<TopicKey, number>> = {}
  for (const r of rows) {
    if (!r.publishedAt || r.publishedAt.getTime() < from || trackOf(r.kind) !== "antrag") continue
    for (const t of new Set(topicsOf(r.short?.de, r.title, r.excerpt, r.about?.de))) out[t] = (out[t] ?? 0) + 1
  }
  return out
}
