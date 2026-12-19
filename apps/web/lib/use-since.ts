"use client"

import * as React from "react"
import { todayIso } from "@workspace/shared-kernel"

import { nextVisit, type Visit } from "@/lib/visit"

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
 * The day of your previous visit, kept on the phone only. Stays the same while you look in again
 * the same day or within a few hours (see nextVisit). `null` on the very first visit.
 */
export function useLastVisit(): string | null {
  return useVisit().since
}

/** This visit: the day of the previous one (`since`) and how many visits there have been on this phone. */
export function useVisit(): { since: string | null; count: number } {
  const [v] = React.useState(() => nextVisit(readJson<Visit>(VISIT_KEY), todayIso(), Date.now()))
  React.useEffect(() => {
    try {
      localStorage.setItem(VISIT_KEY, JSON.stringify(v))
    } catch {
      // private mode: works for this visit only
    }
  }, [v])
  return { since: v.since, count: v.count ?? 1 }
}
