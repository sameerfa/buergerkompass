import { NextResponse } from "next/server"
import { ingestBezirke, ingestStreets } from "@workspace/area/ingest"
import { draftNewKinds, draftNewPapers, refreshVisitedFeeds } from "@workspace/decisions/ingest"
import { draftMatters } from "@workspace/decisions/matters"
import { ingestGrants } from "@workspace/funding/ingest"
import { ingestDipas } from "@workspace/participation/ingest"
import { draftNewProjects, ingestBaustellen, ingestBplaene, ingestBplaeneFestgestellt } from "@workspace/projects/ingest"
import { archiveProtocols, draftPapers, fetchPapers, parseProtocols } from "@workspace/parliament/ingest"
import { ingestMandates } from "@workspace/representation/ingest"

// The daily tick (ADR-003): Vercel Cron calls this once a day with CRON_SECRET.
// Each step records its own success in ops.source_runs; one broken source doesn't stop the rest.
export const maxDuration = 300
export const dynamic = "force-dynamic"

const STEPS: [string, () => Promise<unknown>][] = [
  ["area:bezirke", () => ingestBezirke()],
  ["area:streets", () => ingestStreets()],
  ["projects:baustellen", () => ingestBaustellen()],
  ["projects:bplaene", () => ingestBplaene()],
  ["projects:bplaene-fest", () => ingestBplaeneFestgestellt()],
  ["participation:dipas", () => ingestDipas()],
  ["representation:mandates", () => ingestMandates()],
  ["parliament:protocols", () => archiveProtocols()],
  ["parliament:results", () => parseProtocols()],
  ["parliament:papers", () => fetchPapers()],
  ["parliament:drafts", () => draftPapers()],
  ["decisions:feeds", () => refreshVisitedFeeds()],
  ["funding:grants", () => ingestGrants()],
  ["projects:drafts", () => draftNewProjects()],
  ["decisions:kinds", () => draftNewKinds()],
  ["decisions:drafts", () => draftNewPapers()],
  // Own cron 30 minutes later (vercel.json): reads pages and drafts whole matters, needs most of the 300 s.
  ["decisions:matters", () => draftMatters()],
]

/** Steps with their own cron entry; the main tick skips them. */
const OWN_CRON = new Set(["decisions:matters"])

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  }
  const only = new URL(req.url).searchParams.get("only")
  const started = Date.now()
  const results: unknown[] = []
  for (const [id, run] of STEPS) {
    if (only ? !id.startsWith(only) : OWN_CRON.has(id)) continue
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
  return NextResponse.json({ ms: Date.now() - started, results })
}
