// Home overview (pure, no server imports, so it can be tested).
import { addDaysIso, type ListItem, type NextUp, type TopicKey } from "@workspace/shared-kernel"

export type Projekte = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }

export const FRESH_MAX = 20
export const RUNNING_MAX = 5
/** Without a last visit, "neu" means the last two weeks. */
export const RECENT_DAYS = 14
/** The full list's default time filter, so the "Alle N" count matches what the list shows first. */
export const PERIOD_DAYS = 365

/** Construction sites (Baustellen) and Bebauungspläne: shown as one quiet line, not between the politics. */
export const isBau = (i: ListItem) => i.id.startsWith("bs:") || i.id.startsWith("bp:")
/** Traffic orders of the police (E-Auto-Ladeplätze, Halteverbote …): many small items, bundled on one card. */
export const isOrder = (i: ListItem) => /stra(ss|ß)enverkehrsbeh(oe|ö)rdliche/i.test(`${i.id} ${i.view.title}`)
/** "Wird gerade beraten": politics still deciding (asked for or in consultation), no construction, no orders. */
export const isBeraten = (i: ListItem) => !isBau(i) && !isOrder(i) && (i.step === "beratung" || i.step === "gefordert")

export type Overview = {
  /** New since the last visit, without the traffic orders (those are in `orders`). */
  fresh: ListItem[]
  /** All new items, orders included. */
  freshCount: number
  orders: ListItem[]
  ordersCount: number
  /** Only when nothing is new: the latest items anyway, so the row is never missing. */
  recent: ListItem[]
  beraten: ListItem[]
  beratenCount: number
  bauCount: number
  /** Two short titles for the Baustellen line. */
  bauExamples: ListItem[]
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
  const recent = fresh.length ? [] : all.filter((i) => i.date && i.date <= today && !isOrder(i)).sort(byDate).slice(0, FRESH_MAX)
  const orders = fresh.filter(isOrder)
  const news = fresh.filter((i) => !isOrder(i))
  const cutoff = addDaysIso(today, -PERIOD_DAYS)
  const inPeriod = all.filter((i) => i.ongoing || !i.date || i.date >= cutoff)
  const beraten = inPeriod.filter(isBeraten).sort(byDate)
  const bau = inPeriod.filter((i) => isBau(i) && (i.step === "umsetzung" || i.step === "beratung"))
  const bauExamples = [...bau.filter((i) => i.step === "umsetzung"), ...bau.filter((i) => i.step !== "umsetzung")].slice(0, 2)
  const topicCounts: Partial<Record<TopicKey, number>> = {}
  for (const i of all) for (const k of new Set(i.topics ?? [])) topicCounts[k] = (topicCounts[k] ?? 0) + 1
  const nextUp = d.nextUp.slice(0, 3)
  const refs = new Set(nextUp.map((n) => n.ref))
  return {
    fresh: news.slice(0, FRESH_MAX),
    freshCount: fresh.length,
    orders: orders.slice(0, FRESH_MAX),
    ordersCount: orders.length,
    recent,
    beraten: beraten.slice(0, RUNNING_MAX),
    beratenCount: beraten.length,
    bauCount: bau.length,
    bauExamples,
    allCount: inPeriod.length,
    topicCounts,
    nextUp,
    nextUpItems: d.items.filter((i) => refs.has(i.id)),
    stand: d.stand,
  }
}
