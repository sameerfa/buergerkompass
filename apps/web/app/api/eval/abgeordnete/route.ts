import { NextResponse } from "next/server"
import { HANDBOOK_URL, isComplete, readHandbook } from "@workspace/representation/handbook"
import { handbookText } from "@workspace/representation/ingest"

// What we read from the Bürgerschaft handbook, to check the parser against the real PDF. Public: it only
// shows names from the official handbook. Cached by the CDN for an hour, so it doesn't refetch the PDF each time.
export const maxDuration = 60
export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const { members, unread, sections } = readHandbook(await handbookText())
    const check = isComplete(members, unread)
    const byWk: Record<string, string[]> = {}
    for (const m of members.filter((x) => x.constituencyNo)) (byWk[m.constituencyNo!] ??= []).push(`${m.name} (${m.party}${m.note ? `, ${m.note}` : ""})`)
    const lists: Record<string, string[]> = {}
    for (const m of members.filter((x) => !x.constituencyNo)) (lists[m.party] ??= []).push(`${m.listPosition}. ${m.name}${m.note ? ` (${m.note})` : ""}`)
    return NextResponse.json(
      { source: HANDBOOK_URL, complete: check.ok, problems: check.why, unread, active: members.filter((m) => m.active).length, constituencies: byWk, lists, raw: sections },
      { headers: { "Cache-Control": "public, s-maxage=3600" } }
    )
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 })
  }
}
