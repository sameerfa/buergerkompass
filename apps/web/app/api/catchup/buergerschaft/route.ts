import { NextResponse } from "next/server"
import { catchUp } from "@workspace/parliament/ingest"

import { handle } from "@/lib/server/http"

// One-off catch-up of Bürgerschaft papers and their texts. Public but harmless: at most once per
// 10 minutes, and it only loads what is still missing (see catchUp).
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  return handle(async () => NextResponse.json(await catchUp()))
}
