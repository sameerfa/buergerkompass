// Small fetch helpers for ingest adapters: timeout, retry (api.hamburg.de has short outages), OGC API paging.

const UA = "Buergerkompass/0.1 (+https://github.com/sameerfa/buergerkompass)"

export async function fetchWithRetry(url: string, init: RequestInit = {}, tries = 3, timeoutMs = 30_000): Promise<Response> {
  let last: unknown
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        ...init,
        headers: { "user-agent": UA, ...(init.headers ?? {}) },
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (res.status >= 500) throw new Error(`${res.status} ${res.statusText} for ${url}`)
      return res
    } catch (e) {
      last = e
      if (i < tries - 1) await new Promise((r) => setTimeout(r, 1000 * 2 ** i))
    }
  }
  throw last instanceof Error ? last : new Error(String(last))
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetchWithRetry(url, { ...init, headers: { accept: "application/json", ...(init?.headers ?? {}) } })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
  return (await res.json()) as T
}

export async function fetchText(url: string): Promise<string> {
  const res = await fetchWithRetry(url)
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} for ${url}`)
  return res.text()
}

export type Feature<P = Record<string, unknown>> = {
  type: "Feature"
  id?: string | number
  geometry: { type: string; coordinates: unknown } | null
  properties: P
}

type FeatureCollection<P> = {
  features: Feature<P>[]
  links?: { rel: string; href: string }[]
}

/** Walks an OGC API Features collection page by page (follows rel="next"). */
export async function* ogcFeatures<P = Record<string, unknown>>(firstUrl: string, maxPages = 200): AsyncGenerator<Feature<P>[]> {
  let url: string | undefined = firstUrl
  for (let page = 0; url && page < maxPages; page++) {
    const fc: FeatureCollection<P> = await fetchJson<FeatureCollection<P>>(url)
    yield fc.features
    url = fc.links?.find((l) => l.rel === "next")?.href
  }
}

export const HH_API = "https://api.hamburg.de/datasets/v1"
