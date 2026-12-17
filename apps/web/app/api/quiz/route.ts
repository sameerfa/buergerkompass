import { NextResponse } from "next/server"
import { countAnswer, shares } from "@workspace/participation/quiz"

import { handle } from "@/lib/server/http"
import { QUIZ } from "@/lib/quiz"

const BY_ID = new Map(QUIZ.map((q) => [q.id, q]))

/** Share of right answers for today's questions (shown only from QUIZ_MIN_ANSWERS on). */
export async function GET(req: Request) {
  return handle(async () => {
    const ids = (new URL(req.url).searchParams.get("ids") ?? "").split(",").filter((id) => BY_ID.has(id)).slice(0, 10)
    return NextResponse.json({ shares: await shares(ids) }, { headers: { "Cache-Control": "public, s-maxage=300" } })
  })
}

/**
 * One answer: the question and the option picked. Whether it was right is decided here, from the catalogue.
 * Nothing about the person or device is stored, only the two counters.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = (await req.json().catch(() => null)) as { question?: unknown; pick?: unknown } | null
    const q = typeof body?.question === "string" ? BY_ID.get(body.question) : undefined
    const pick = body?.pick
    if (!q || (pick !== 0 && pick !== 1 && pick !== 2)) return NextResponse.json({ error: "bad request" }, { status: 400 })
    return NextResponse.json(await countAnswer(q.id, pick === q.correct), { headers: { "Cache-Control": "no-store" } })
  })
}
