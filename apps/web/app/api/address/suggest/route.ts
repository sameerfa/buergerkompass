import { NextResponse } from "next/server"
import { suggestStreets } from "@workspace/area"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { handle } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.streets, SOURCES.bezirke)
  return handle(async () => {
    const q = new URL(req.url).searchParams.get("q") ?? ""
    const streets = await suggestStreets(q.replace(/\s+\d.*$/, ""))
    return NextResponse.json({ streets }, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } })
  })
}
