import { NextResponse } from "next/server"
import { parseAddress, resolveAddress } from "@workspace/area"

import { handle } from "@/lib/server/http"

// POST so addresses never end up in URLs, CDN logs or caches. Nothing about the caller is stored.
export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => ({}))) as { address?: string }
    const parsed = parseAddress(String(body.address ?? "").slice(0, 200))
    if (!parsed) return NextResponse.json({ error: "need-number" }, { status: 422 })
    // Unknown addresses are looked up at api.hamburg.de, which has outages: say so instead of "not found".
    const area = await resolveAddress(parsed.street, parsed.number).catch((e: unknown) => {
      console.error(e)
      return "unavailable" as const
    })
    if (area === "unavailable") return NextResponse.json({ error: "lookup-unavailable" }, { status: 503 })
    if (!area) return NextResponse.json({ error: "not-found" }, { status: 404 })
    return NextResponse.json({ area }, { headers: { "Cache-Control": "no-store" } })
  })
}
