import { NextResponse } from "next/server"
import { ingestBezirke, ingestStreets } from "@workspace/area/ingest"
import { draftNewKinds, draftNewPapers, refreshVisitedFeeds } from "@workspace/decisions/ingest"
import { ingestMeetings } from "@workspace/decisions/meetings"
import { draftMatters, refreshOutcomes } from "@workspace/decisions/matters"
import { ingestGrants } from "@workspace/funding/ingest"
import { ingestDipas, ingestHearings, ingestVolk } from "@workspace/participation/ingest"
import { draftBplaene, draftNewProjects, ingestBaustellen, ingestBplaene, ingestBplaeneFestgestellt, ingestVerkehrsBaustellen } from "@workspace/projects/ingest"
import { archiveProtocols, draftPapers, fetchPapers, parseProtocols } from "@workspace/parliament/ingest"
import { ingestMandates } from "@workspace/representation/ingest"
import { expireShared } from "@/lib/server/shared"

// The daily tick (ADR-003): Vercel Cron calls this once a day with CRON_SECRET.
// Each step records its own success in ops.source_runs; one broken source doesn't stop the rest.
export const maxDuration = 300
export const dynamic = "force-dynamic"

const STEPS: [string, () => Promise<unknown>][] = [
  ["area:bezirke", () => ingestBezirke()],
  ["area:streets", () => ingestStreets()],
  ["projects:baustellen", () => ingestBaustellen()],
  ["projects:verkehr", () => ingestVerkehrsBaustellen()],
  ["projects:bplaene", () => ingestBplaene()],
  ["projects:bplaene-fest", () => ingestBplaeneFestgestellt()],
  ["participation:dipas", () => ingestDipas()],
  ["participation:hearings", () => ingestHearings()],
  ["participation:volk", () => ingestVolk()],
  ["representation:mandates", () => ingestMandates()],
  ["parliament:protocols", () => archiveProtocols()],
  ["parliament:results", () => parseProtocols()],
  ["parliament:papers", () => fetchPapers()],
  ["decisions:feeds", () => refreshVisitedFeeds()],
  ["decisions:meetings", () => ingestMeetings({ budgetMs: 45_000 })],
  ["funding:grants", () => ingestGrants()],
  ["projects:drafts", () => draftNewProjects()],
  ["projects:bplan-drafts", () => draftBplaene()],
  ["decisions:kinds", () => draftNewKinds()],
  ["decisions:drafts", () => draftNewPapers()],
  // Own cron, between the feeds and the texts: reads up to 300 pages, one at a time.
  ["decisions:outcomes", () => refreshOutcomes()],
  // Own cron 30 minutes later (vercel.json): AI texts, which need most of the 300 s.
  ["parliament:drafts", () => draftPapers()],
  ["decisions:matters", () => draftMatters()],
]

/** Steps with their own cron entry; the main tick skips them. */
const OWN_CRON = new Set(["decisions:outcomes", "parliament:drafts", "decisions:matters"])

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  // "?only=a,b": steps whose id starts with one of these.
  const only = new URL(req.url).searchParams.get("only")?.split(",").filter(Boolean) ?? null
  const started = Date.now()
  const results: unknown[] = []
  for (const [id, run] of STEPS) {
    if (only ? !only.some((o) => id.startsWith(o)) : OWN_CRON.has(id)) continue
    if (Date.now() - started > 270_000) {
      results.push({ id, ok: false, error: "out of time, runs tomorrow" })
      continue
    }
    try {
      results.push(await run())
    } catch (e) {
      results.push({ id, ok: false, error: e instanceof Error ? e.message : String(e) })
    }
  }
  // The night's imports changed what visitors share: drop every shared copy once, at the end.
  await expireShared(["projects", "papers", "parliament", "meetings", "matters", "streets", "kinds"])
  return NextResponse.json({ ms: Date.now() - started, results })
}
