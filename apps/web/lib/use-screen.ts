"use client"

import * as React from "react"
import { roundPoint, type AreaInfo } from "@workspace/shared-kernel"

/** Query string a screen sends: the ~100 m rounded point and area keys, never the house number. */
export function areaQuery(a: AreaInfo, extra: Record<string, string> = {}): string {
  const p = roundPoint(a.lat, a.lon)
  const q = new URLSearchParams({
    lat: String(p.lat),
    lon: String(p.lon),
    bezirk: a.bezirk,
    ...(a.stadtteil ? { stadtteil: a.stadtteil } : {}),
    street: a.street,
    ...(a.wkBu ? { wkBu: a.wkBu } : {}),
    ...extra,
  })
  return q.toString()
}

type State<T> = { data: T | null; error: boolean; loading: boolean; stale: boolean }

type Saved<T> = { url: string; data: T }

/** `since` only moves the "new" row, so yesterday's answer for the same place still fits as a first picture. */
const sameScreen = (a: string, b: string) => {
  const strip = (u: string) => {
    const [path, query = ""] = u.split("?")
    const q = new URLSearchParams(query)
    q.delete("since")
    return `${path}?${q.toString()}`
  }
  return strip(a) === strip(b)
}

function readSaved<T>(key: string): Saved<T> | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as Saved<T> | null
  } catch {
    return null
  }
}

/**
 * Fetches a screen's JSON and keeps the last good answer on the phone. That answer shows at once while the
 * new one loads (so a screen opened again doesn't wait on the network), and it stays, marked stale, when offline.
 */
export function useScreen<T>(url: string | null): State<T> & { reload: () => void } {
  const [state, setState] = React.useState<State<T>>({ data: null, error: false, loading: Boolean(url), stale: false })
  const [nonce, setNonce] = React.useState(0)

  React.useEffect(() => {
    if (!url) return
    let cancelled = false
    const cacheKey = `bk.screen:${url.split("?")[0]}`
    const saved = readSaved<T>(cacheKey)
    const fallback = saved && sameScreen(saved.url, url) ? saved.data : null
    setState((s) => ({ data: fallback ?? s.data, loading: true, error: false, stale: false }))
    fetch(url)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status))
        const data = (await res.json()) as T
        if (cancelled) return
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ url, data }))
        } catch {
          // storage full or private mode
        }
        setState({ data, error: false, loading: false, stale: false })
      })
      .catch(() => {
        if (cancelled) return
        // Offline: the last answer for this screen, even from another place, beats an error.
        if (saved) return setState({ data: saved.data, error: false, loading: false, stale: true })
        setState({ data: null, error: true, loading: false, stale: false })
      })
    return () => {
      cancelled = true
    }
  }, [url, nonce])

  return { ...state, reload: () => setNonce((n) => n + 1) }
}
