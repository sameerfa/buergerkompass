// Home overview (pure, no server imports, so it can be tested).
import { addDaysIso, type ListItem, type NextUp, type TopicKey } from "@workspace/shared-kernel"

export type Projekte = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }

export const FRESH_MAX = 20
export const RUNNING_MAX = 5
/** Without a last visit, "neu" means the last two weeks. */
export const RECENT_DAYS = 14
/** The full list's default time filter, so the "Alle N" count matches what the list shows first. */
export const PERIOD_DAYS = 365

export type Overview = {
  fresh: ListItem[]
  freshCount: number
  /** Only when nothing is new: the latest items anyway, so the row is never missing. */
  recent: ListItem[]
  running: ListItem[]
  runningCount: number
  allCount: number
  topicCounts: Partial<Record<TopicKey, number>>
  nextUp: NextUp[]
  /** Items the "Als Nächstes" lines open. */
  nextUpItems: ListItem[]
  stand: string | null
}

/**
 * The home screen needs a few dozen items, not the whole list (≈2 MB for a big Bezirk).
 * `since`: the day of the last visit (from the phone), or null on a first visit.
 */
export function overviewOf(d: Projekte, since: string | null, today: string): Overview {
  const all = [...d.items, ...d.papers]
  const from = since ?? addDaysIso(today, -RECENT_DAYS)
  const byDate = (x: ListItem, y: ListItem) => (y.date ?? "").localeCompare(x.date ?? "")
  const fresh = all.filter((i) => i.date && i.date > from && i.date <= today).sort(byDate)
  const recent = fresh.length ? [] : all.filter((i) => i.date && i.date <= today).sort(byDate).slice(0, FRESH_MAX)
  const cutoff = addDaysIso(today, -PERIOD_DAYS)
  const inPeriod = all.filter((i) => i.ongoing || !i.date || i.date >= cutoff)
  const running = inPeriod.filter((i) => i.step === "umsetzung" || i.step === "beratung")
  const topicCounts: Partial<Record<TopicKey, number>> = {}
  for (const i of all) for (const k of new Set(i.topics ?? [])) topicCounts[k] = (topicCounts[k] ?? 0) + 1
  const nextUp = d.nextUp.slice(0, 3)
  const refs = new Set(nextUp.map((n) => n.ref))
  return {
    fresh: fresh.slice(0, FRESH_MAX),
    freshCount: fresh.length,
    recent,
    running: running.slice(0, RUNNING_MAX),
    runningCount: running.length,
    allCount: inPeriod.length,
    topicCounts,
    nextUp,
    nextUpItems: d.items.filter((i) => refs.has(i.id)),
    stand: d.stand,
  }
}
