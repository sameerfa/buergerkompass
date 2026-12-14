import { NextResponse } from "next/server"
import { evalDrafts } from "@workspace/decisions/draft-eval"

// Test-set run of the AI prompt for matters (claude/redaktionsleitfaden.md). Public: it shows only
// drafts of public papers, and runs at most once per prompt version (then served from the table).
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    return NextResponse.json(await evalDrafts())
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
