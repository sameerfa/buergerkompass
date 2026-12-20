import { NextResponse } from "next/server"
import { fetchText } from "@workspace/db/http"
import { DIPLAN_URL, parseDiplan, parseUvp, UVP_URL } from "@workspace/participation/hearings"
import { readAnzeiger, withObjectionDeadlines } from "@workspace/participation/ingest"

// What we read from DiPlanBeteiligung and the UVP portal right now, to check the parsers against the live
// sources. Public: only official, published data. Cached by the CDN for an hour.
export const maxDuration = 120
export const dynamic = "force-dynamic"

const day = (d: Date | null) => d?.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" }) ?? null

async function check(load: () => Promise<ReturnType<typeof parseDiplan>>) {
  try {
    const all = await load()
    const now = new Date()
    const open = all.filter((h) => h.endsAt && h.endsAt >= now)
    return {
      ok: true,
      total: all.length,
      open: open.map((h) => ({ id: h.id, kind: h.kind, title: h.title, from: day(h.startsAt), to: day(h.endsAt), objectionUntil: day(h.objectionUntil), at: h.hearingAt?.toISOString() ?? null, place: h.place, planKey: h.planKey, bezirk: h.bezirk, responsible: h.responsible, point: h.lat != null ? [h.lat, h.lon] : null, notice: h.notice, about: h.about?.slice(0, 160) })),
      latest: all
        .filter((h) => !open.includes(h))
        .sort((a, b) => (b.endsAt?.getTime() ?? 0) - (a.endsAt?.getTime() ?? 0))
        .slice(0, 5)
        .map((h) => ({ kind: h.kind, title: h.title, from: day(h.startsAt), to: day(h.endsAt), objectionUntil: day(h.objectionUntil), bezirk: h.bezirk })),
    }
  } catch (e) {
    // Details go to the server log, not to whoever calls this public route.
    console.error(e)
    return { ok: false, error: "fetch or parse failed" }
  }
}

export async function GET() {
  const [diplan, uvp, anzeiger] = await Promise.all([
    check(async () => parseDiplan(await fetchText(DIPLAN_URL))),
    check(async () => withObjectionDeadlines(parseUvp(await fetchText(UVP_URL)))),
    check(() => readAnzeiger()),
  ])
  return NextResponse.json({ diplan, uvp, anzeiger }, { headers: { "Cache-Control": "public, s-maxage=3600" } })
}
