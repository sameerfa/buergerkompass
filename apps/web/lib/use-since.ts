"use client"

import * as React from "react"
import { todayIso } from "@workspace/shared-kernel"

const VISIT_KEY = "bk.visit"

/** Reads localStorage; screens only mount on the client (behind AreaGate), so this is safe in render. */
export function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null
  } catch {
    return null
  }
}

/**
 * The day of your previous visit, kept on the phone only. Stays the same for the whole day and only
 * moves on when you come back on a later day. `null` on the very first visit (then nothing counts as new).
 */
export function useLastVisit(): string | null {
  const [v] = React.useState(() => {
    const today = todayIso()
    const stored = readJson<{ seen: string; since: string | null }>(VISIT_KEY)
    const since = !stored ? null : stored.seen === today ? stored.since : stored.seen
    return { since, today }
  })
  React.useEffect(() => {
    try {
      localStorage.setItem(VISIT_KEY, JSON.stringify({ seen: v.today, since: v.since }))
    } catch {
      // private mode: works for this visit only
    }
  }, [v])
  return v.since
}
