import { watchState } from "@workspace/decisions/watch"

import { handle } from "@/lib/server/http"
import { NextResponse } from "next/server"

// State of followed matters. The list lives on the device; only ids come in (no account, no profile).
export async function GET(req: Request) {
  return handle(async () => {
    const ids = (new URL(req.url).searchParams.get("ids") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => /^https:\/\/bv-hh\.de\//.test(s))
      .slice(0, 50)
    const state = await watchState(ids)
    return NextResponse.json({ state }, { headers: { "Cache-Control": "private, no-store" } })
  })
}
