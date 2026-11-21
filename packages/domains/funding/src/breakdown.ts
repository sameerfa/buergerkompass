// What a Bezirksamt's grants are for, by topic. Pure (no DB), so it's testable.
import { topicsOf, type TopicKey } from "@workspace/shared-kernel"

export type TopicShare = { key: TopicKey | "other"; sum: number; count: number }

/**
 * Sums grants per topic, biggest first; "other" (no rule fits) always last.
 * "geld" is skipped as a topic: grant purposes often say "Zuwendung" or "Sondermittel",
 * which says nothing about what the money is for.
 */
export function splitByTopic(rows: { purpose: string | null; amount: number | null }[]): TopicShare[] {
  const acc = new Map<TopicShare["key"], TopicShare>()
  for (const r of rows) {
    if (r.amount == null || r.amount <= 0) continue
    const key = topicsOf(r.purpose).find((k) => k !== "geld") ?? "other"
    const cur = acc.get(key) ?? { key, sum: 0, count: 0 }
    cur.sum += r.amount
    cur.count += 1
    acc.set(key, cur)
  }
  return [...acc.values()].sort((a, b) => (a.key === "other" ? 1 : b.key === "other" ? -1 : b.sum - a.sum))
}
