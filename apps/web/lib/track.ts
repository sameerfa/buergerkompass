"use client"

import { pageview } from "@vercel/analytics"
import type { Ref } from "@workspace/shared-kernel"

/**
 * A short, readable id for the statistics, never a full URL:
 * "https://bv-hh.de/hamburg-mitte/documents/123" → "hamburg-mitte-123", "23/6017" → "23-6017", "bs:4711" → "bs-4711".
 */
export function refSlug(id: string): string {
  let s = id
  if (s.startsWith("protocol:")) {
    s = `protokoll-${(s.slice(9).split("?")[0]!.split("/").pop() ?? "").replace(/\.pdf$/i, "")}`
  } else if (/^https?:\/\//.test(s)) {
    try {
      s = new URL(s).pathname.replace(/\/documents\//, "/")
    } catch {
      // not a URL after all: slug it as it is
    }
  }
  return (
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80) || "x"
  )
}

/**
 * Bottom sheets and the sources opened in them count as pages of their own in Vercel Web Analytics:
 * "/blatt/decisions/hamburg-mitte-123" for a sheet, "/quelle/parliament/23-6017" for a source.
 * Paths, not query parameters: Vercel's dashboard only reports paths and routes, and our beforeSend drops
 * every query string anyway. The URL in the address bar doesn't change.
 */
export function trackView(kind: "blatt" | "quelle", ref: Ref) {
  pageview({ route: `/${kind}/${ref.domain}/[id]`, path: `/${kind}/${ref.domain}/${refSlug(ref.id)}` })
}
