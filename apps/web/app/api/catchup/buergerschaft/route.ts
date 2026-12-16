import { NextResponse } from "next/server"
import { catchUp } from "@workspace/parliament/ingest"

// One-off catch-up of Bürgerschaft papers and their texts. Public but harmless: at most once per
// 10 minutes, and it only loads what is still missing (see catchUp).
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(await catchUp())
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
