// "Mitreden": how long you can still take part. Pure, so it can be tested.
import type { ListItem } from "@workspace/shared-kernel"

/** Whole days until the last day (0 = today); null without an end, or when that day is over. */
export function daysLeft(item: ListItem, today: string): number | null {
  return item.date ? daysUntil(item.date, today) : null
}

/** Whole days from one ISO day to another; null when it is over. */
export function daysUntil(day: string, from: string): number | null {
  const n = Math.round((Date.parse(`${day.slice(0, 10)}T12:00:00Z`) - Date.parse(`${from.slice(0, 10)}T12:00:00Z`)) / 86_400_000)
  return n < 0 ? null : n
}

/** What ends first comes first; without a known end last. Ties keep the server's order (near you first). */
export function soonestFirst(live: ListItem[], today: string): ListItem[] {
  const n = (i: ListItem) => daysLeft(i, today) ?? Number.POSITIVE_INFINITY
  return [...live].sort((a, b) => (n(a) === n(b) ? 0 : n(a) - n(b)))
}
