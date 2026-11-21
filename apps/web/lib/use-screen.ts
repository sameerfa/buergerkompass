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

/** Fetches a screen's JSON; keeps the last good answer on the phone for offline use. */
export function useScreen<T>(url: string | null): State<T> & { reload: () => void } {
  const [state, setState] = React.useState<State<T>>({ data: null, error: false, loading: Boolean(url), stale: false })
  const [nonce, setNonce] = React.useState(0)

  React.useEffect(() => {
    if (!url) return
    let cancelled = false
    const cacheKey = `bk.screen:${url.split("?")[0]}`
    setState((s) => ({ ...s, loading: true, error: false }))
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
        try {
          const cached = JSON.parse(localStorage.getItem(cacheKey) ?? "null") as { url: string; data: T } | null
          if (cached) return setState({ data: cached.data, error: false, loading: false, stale: true })
        } catch {
          // ignore
        }
        setState({ data: null, error: true, loading: false, stale: false })
      })
    return () => {
      cancelled = true
    }
  }, [url, nonce])

  return { ...state, reload: () => setNonce((n) => n + 1) }
}
