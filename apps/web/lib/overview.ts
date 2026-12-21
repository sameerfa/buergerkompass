// Home overview (pure, no server imports, so it can be tested).
import { addDaysIso, type ListItem, type NextUp, type Scope, type TopicKey } from "@workspace/shared-kernel"

export type Projekte = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }

export const FRESH_MAX = 20
export const RUNNING_MAX = 5
/** Without a last visit, "neu" means the last two weeks. */
export const RECENT_DAYS = 14
/** The full list's default time filter, so the "Alle N" count matches what the list shows first. */
export const PERIOD_DAYS = 365

/** Construction sites (Baustellen) and Bebauungspläne: shown as one quiet line, not between the politics. */
export const isBau = (i: ListItem) => i.id.startsWith("bs:") || i.id.startsWith("vm:") || i.id.startsWith("bp:")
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
  /** The nearest places for the small map on the home screen (only coordinates: it is a picture, not a list). */
  bauPins: { lat: number; lon: number; plan: boolean }[]
  allCount: number
  topicCounts: Partial<Record<TopicKey, number>>
  nextUp: NextUp[]
  /** Items the "Als Nächstes" lines open. */
  nextUpItems: ListItem[]
  stand: string | null
}

/** Facts a card reads (whoShort: "who decides?"). Everything else in the sheet loads when it opens. */
const CARD_FACTS = new Set(["Wer entscheidet?"])

/**
 * A card's copy of an item: what the cards show, without the sheet's facts, timeline, contacts and texts
 * (≈80 % of the overview). `partial` tells the sheet to load the full view, from the list of `scope`.
 */
export function slimItem(i: ListItem, scope: Scope): ListItem {
  const v = i.view
  return {
    ...i,
    view: {
      ref: v.ref,
      kind: v.kind,
      title: v.title,
      stage: v.stage,
      topics: v.topics,
      step: v.step,
      status: v.status,
      badges: v.badges,
      about: v.about,
      forYou: v.forYou,
      forYouLabel: v.forYouLabel,
      aiDraft: v.aiDraft,
      facts: v.facts.filter((f) => CARD_FACTS.has(f.label.de)),
      sources: [],
      partial: scope,
    },
  }
}

/**
 * The home screen needs a few dozen items, not the whole list (≈2 MB for a big Bezirk).
 * `since`: the day of the last visit (from the phone), or null on a first visit.
 */
export function overviewOf(d: Projekte, since: string | null, today: string): Overview {
  const all = [...d.items, ...d.papers]
  const from = since ?? addDaysIso(today, -RECENT_DAYS)
  // Same day: by id. bv-hh publishes in batches with one timestamp, and the database returns ties in any
  // order, so without this the cards at the cut (20 on top, 5 below) changed from one load to the next.
  const byDate = (x: ListItem, y: ListItem) => (y.date ?? "").localeCompare(x.date ?? "") || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)
  const fresh = all.filter((i) => i.date && i.date > from && i.date <= today).sort(byDate)
  const recent = fresh.length ? [] : all.filter((i) => i.date && i.date <= today && !isOrder(i)).sort(byDate).slice(0, FRESH_MAX)
  const orders = fresh.filter(isOrder)
  const news = fresh.filter((i) => !isOrder(i))
  const cutoff = addDaysIso(today, -PERIOD_DAYS)
  const inPeriod = all.filter((i) => i.ongoing || !i.date || i.date >= cutoff)
  const beraten = inPeriod.filter(isBeraten).sort(byDate)
  // What the row on top already shows is not listed again underneath (the count still covers all).
  const onTop = new Set([...news.slice(0, FRESH_MAX), ...recent].map((i) => i.id))
  const bau = inPeriod.filter((i) => isBau(i) && (i.step === "umsetzung" || i.step === "beratung"))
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
    beraten: mixed(beraten.filter((i) => !onTop.has(i.id)), RUNNING_MAX),
    beratenCount: beraten.length,
    bauCount: bau.length,
    bauPins: bauPinsOf(bau),
    allCount: inPeriod.length,
    topicCounts,
    nextUp,
    nextUpItems: d.items.filter((i) => refs.has(i.id)),
    stand: d.stand,
  }
}

/**
 * "Wird gerade beraten" as a mix (feedback 21.12.2026): one item per topic before any topic gets a second,
 * and both steps (asked for, in consultation) when both exist. Newest first within each topic; the picks are
 * shown newest first. Items without a topic share one bucket. `list` must be sorted newest first.
 */
export function mixed(list: ListItem[], n: number): ListItem[] {
  const buckets = new Map<string, ListItem[]>()
  for (const i of list) {
    const k = i.topics?.[0] ?? ""
    buckets.set(k, [...(buckets.get(k) ?? []), i])
  }
  // Round-robin over the topics, the topic with the newest item first.
  const picked: ListItem[] = []
  for (let round = 0; picked.length < n && picked.length < list.length; round++) {
    for (const b of buckets.values()) {
      if (picked.length >= n) break
      if (b[round]) picked.push(b[round]!)
    }
  }
  // Only one step picked though the other exists: its newest item takes the last place.
  const steps = new Set(picked.map((i) => i.step))
  const other = steps.size === 1 ? list.find((i) => i.step !== picked[0]?.step && !picked.includes(i)) : undefined
  if (other && picked.length >= 2) picked[picked.length - 1] = other
  const order = new Map(list.map((i, idx) => [i.id, idx]))
  return picked.sort((a, b) => order.get(a.id)! - order.get(b.id)!)
}

/** The small map on the home screen: the nearest places only, so it never gets crowded. */
export function bauPinsOf(bau: ListItem[], n = 10): Overview["bauPins"] {
  return bau
    .filter((i) => i.point)
    .sort((a, b) => (a.distanceM ?? Number.POSITIVE_INFINITY) - (b.distanceM ?? Number.POSITIVE_INFINITY))
    .slice(0, n)
    .map((i) => ({ lat: i.point!.lat, lon: i.point!.lon, plan: i.id.startsWith("bp:") }))
}

/** The overview with slim cards: every list in it carries card copies (see slimItem). */
export function slimOverview(o: Overview, scope: Scope): Overview {
  const slim = (list: ListItem[]) => list.map((i) => slimItem(i, scope))
  return { ...o, fresh: slim(o.fresh), orders: slim(o.orders), recent: slim(o.recent), beraten: slim(o.beraten), nextUpItems: slim(o.nextUpItems) }
}
