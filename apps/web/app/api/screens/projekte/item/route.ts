import { NextResponse } from "next/server"
import { viewOf } from "@workspace/shared-kernel"

import { BadRequest, cached, handle, readArea } from "@/lib/server/http"
import { loadProjekteShared } from "@/lib/server/projekte"

export const maxDuration = 300

/** The full view of one item of the Projekte list (what a slim card on the home screen opens). */
export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url)
    // The sheet only knows the view's ref, which for a merged matter is its lead paper, not the item id.
    const domain = url.searchParams.get("domain")
    const id = url.searchParams.get("id")
    if (!domain || !id) throw new BadRequest("domain or id missing")
    const d = await loadProjekteShared(readArea(url))
    const item = [...d.items, ...d.papers].find((i) => i.view.ref.domain === domain && i.view.ref.id === id)
    if (!item) return NextResponse.json({ error: "not found" }, { status: 404 })
    return cached(viewOf(item), d.stand ? undefined : 0)
  })
}
