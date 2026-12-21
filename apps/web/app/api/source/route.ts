import { NextResponse } from "next/server"
import type { Ref } from "@workspace/shared-kernel"

import { handle } from "@/lib/server/http"
import { officialUrlFor, sourceView } from "@/lib/server/source"

export const maxDuration = 60

const DOMAINS: Ref["domain"][] = ["projects", "decisions", "parliament", "participation", "representation", "funding"]

/** The official page of one item, readable inside the bottom sheet. ?domain=projects&id=bs:123 */
export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams
    const domain = q.get("domain") as Ref["domain"] | null
    const id = q.get("id")
    if (!domain || !DOMAINS.includes(domain) || !id) return NextResponse.json({ error: "bad ref" }, { status: 400 })
    const url = await officialUrlFor({ domain, id: id.slice(0, 500) })
    if (!url) return NextResponse.json({ error: "no source" }, { status: 404 })
    const view = await sourceView(url)
    return NextResponse.json(view, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
  })
}
