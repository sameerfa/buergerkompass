import { NextResponse } from "next/server"
import { evalDrafts } from "@workspace/decisions/draft-eval"

import { handle } from "@/lib/server/http"

// Test-set run of the AI prompt for matters (claude/redaktionsleitfaden.md). Public: it shows only
// drafts of public papers, and runs at most once per prompt version (then served from the table).
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  return handle(async () => NextResponse.json(await evalDrafts()))
}
