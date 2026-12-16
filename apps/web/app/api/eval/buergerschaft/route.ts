import { NextResponse } from "next/server"
import { evalDecisions } from "@workspace/parliament/draft-eval"

// Test-set run of the Bürgerschaft prompt. Public: drafts of public papers only, at most one run per prompt version.
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(await evalDecisions())
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
