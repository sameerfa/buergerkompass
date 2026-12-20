import { NextResponse } from "next/server"
import { evalDecisions } from "@workspace/parliament/draft-eval"

import { handle } from "@/lib/server/http"

// Test-set run of the Bürgerschaft prompt. Public: drafts of public papers only, at most one run per prompt version.
export const maxDuration = 300
export const dynamic = "force-dynamic"

export async function GET() {
  return handle(async () => NextResponse.json(await evalDecisions()))
}
