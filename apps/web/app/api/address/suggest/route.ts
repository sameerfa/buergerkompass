import { NextResponse } from "next/server"
import { suggestStreets } from "@workspace/area"

import { handle } from "@/lib/server/http"

export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams.get("q") ?? ""
    const streets = await suggestStreets(q.replace(/\s+\d.*$/, ""))
    return NextResponse.json({ streets }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
  })
}
