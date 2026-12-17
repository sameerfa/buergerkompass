import "server-only"

import { NextResponse } from "next/server"
import { BEZIRKE, roundPoint, type Scope } from "@workspace/shared-kernel"

export class BadRequest extends Error {}

/** Reads the area keys a screen sends. The point is re-rounded here so the CDN cache key is ~100 m. */
export function readArea(url: URL) {
  const lat = Number(url.searchParams.get("lat"))
  const lon = Number(url.searchParams.get("lon"))
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 53.3 || lat > 53.8 || lon < 9.6 || lon > 10.4) {
    throw new BadRequest("lat/lon outside Hamburg")
  }
  const bezirk = url.searchParams.get("bezirk") ?? ""
  if (!(BEZIRKE as readonly string[]).includes(bezirk)) throw new BadRequest("unknown bezirk")
  const scopeRaw = url.searchParams.get("scope")
  // Screens choose between "Mein Bezirk" (which includes what is near you) and all of Hamburg. An old "near" link lands in the Bezirk.
  const scope: Scope = scopeRaw === "city" ? "city" : "bezirk"
  return {
    ...roundPoint(lat, lon),
    bezirk,
    scope,
    stadtteil: url.searchParams.get("stadtteil")?.slice(0, 80) || null,
    street: (url.searchParams.get("street") ?? "").slice(0, 120),
    wkBu: url.searchParams.get("wkBu")?.slice(0, 4) || null,
  }
}

/**
 * Cached at Vercel's edge per URL: 15 min fresh, then served stale for a day while refreshing.
 * Pass sMaxAge 0 while a screen's sources haven't loaded yet, so an empty first answer isn't cached.
 */
export function cached(data: unknown, sMaxAge = 900) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": sMaxAge > 0 ? `public, s-maxage=${sMaxAge}, stale-while-revalidate=86400` : "no-store",
    },
  })
}

export function handle(fn: () => Promise<Response>): Promise<Response> {
  return fn().catch((e: unknown) => {
    if (e instanceof BadRequest) return NextResponse.json({ error: e.message }, { status: 400 })
    console.error(e)
    return NextResponse.json({ error: "server error" }, { status: 500 })
  })
}
