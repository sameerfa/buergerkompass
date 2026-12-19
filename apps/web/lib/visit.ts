// When does a new visit start? (pure, so it can be tested)

/** Opening the app again within this time counts as the same visit, also across midnight. */
export const VISIT_GAP_MS = 4 * 60 * 60 * 1000

/** `count`: visits so far on this phone (a visit as below), for the one-time feedback card. */
export type Visit = { seen: string; since: string | null; at?: number; count?: number }

/**
 * `since` is the day of your previous visit; "neu" means newer than that day.
 * It stays while you look in several times a day, or again within a few hours,
 * so cards don't vanish just because you opened the app twice.
 */
export function nextVisit(stored: Visit | null, today: string, now: number): Visit {
  if (!stored) return { seen: today, since: null, at: now, count: 1 }
  const same = stored.seen === today || (stored.at !== undefined && now - stored.at < VISIT_GAP_MS)
  const count = stored.count ?? 1
  return { seen: today, since: same ? stored.since : stored.seen, at: now, count: same ? count : count + 1 }
}
