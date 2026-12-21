import "server-only"

import { after } from "next/server"
import { ingestBezirke, ingestStreets } from "@workspace/area/ingest"
import { ingestGrants } from "@workspace/funding/ingest"
import { ingestDipas, ingestHearings, ingestVolk } from "@workspace/participation/ingest"
import { draftNewKinds, draftNewPapers } from "@workspace/decisions/ingest"
import { ingestMeetings } from "@workspace/decisions/meetings"
import { bezirkSlug } from "@workspace/shared-kernel"
import { draftNewProjects, ingestBaustellen, ingestBplaene, ingestVerkehrsBaustellen } from "@workspace/projects/ingest"
import { ingestMandates } from "@workspace/representation/ingest"
import { isStale, markTried, triedWithin } from "@workspace/db/ops"

import { expireShared, type SharedTag } from "@/lib/server/shared"

const DAY = 24 * 3600 * 1000

type Source = { id: string; maxAge: number; run: () => Promise<unknown> }

/** Sources a screen depends on, with how old they may get before a visit refreshes them (ADR-003: daily tick + refresh on demand). */
export const SOURCES = {
  bezirke: { id: "area:bezirke", maxAge: 365 * DAY, run: () => ingestBezirke(true) },
  streets: { id: "area:streets", maxAge: 30 * DAY, run: () => ingestStreets(true) },
  // Only requested while the register has no street points yet (first deploy after adding them):
  // loads them on the first visit instead of waiting for the nightly job.
  streetPoints: { id: "area:street-points", maxAge: 30 * DAY, run: () => ingestStreets(true) },
  baustellen: { id: "projects:baustellen", maxAge: 2 * DAY, run: async () => { await ingestBaustellen(); await draftNewProjects() } },
  // Police traffic reports: short closures come and go within days.
  verkehr: { id: "projects:verkehr", maxAge: 6 * 3600 * 1000, run: () => ingestVerkehrsBaustellen() },
  bplaene: { id: "projects:bplaene", maxAge: 2 * DAY, run: () => ingestBplaene() },
  dipas: { id: "participation:dipas", maxAge: 2 * DAY, run: () => ingestDipas() },
  hearings: { id: "participation:hearings", maxAge: DAY, run: () => ingestHearings() },
  volk: { id: "participation:volk", maxAge: DAY, run: () => ingestVolk() },
  mandates: { id: "representation:mandates", maxAge: 8 * DAY, run: () => ingestMandates(true) },
  grants: { id: "funding:grants", maxAge: 8 * DAY, run: () => ingestGrants(true) },
  // Plain-language drafts (only with OPENAI_API_KEY): new papers, unknown paper types, new construction sites.
  paperDrafts: { id: "decisions:drafts", maxAge: 30 * 60 * 1000, run: async () => { await draftNewKinds(); await draftNewPapers() } },
  projectDrafts: { id: "projects:drafts", maxAge: 6 * 3600 * 1000, run: () => draftNewProjects() },
} satisfies Record<string, Source>

/**
 * After the response is sent, refresh any of these sources that are missing or too old.
 * The visitor never waits; a failing source is retried at most every 15 minutes.
 * This is also how a fresh deployment fills its database: the first visit loads the data.
 */
/** Upcoming meetings of one Bezirk (calendar + agendas), refreshed when someone from there looks. */
export function meetingsSource(bezirk: string): Source {
  return { id: `decisions:meetings:${bezirkSlug(bezirk)}`, maxAge: DAY, run: () => ingestMeetings({ bezirke: [bezirk], budgetMs: 40_000 }) }
}

/** Which shared loads an import changes (see shared.ts). */
export function tagsOf(sourceId: string): SharedTag[] {
  if (sourceId.startsWith("projects:")) return ["projects"]
  if (sourceId === "decisions:drafts") return ["papers", "kinds"]
  if (sourceId.startsWith("decisions:meetings")) return ["meetings"]
  if (sourceId.startsWith("area:street")) return ["streets"]
  return []
}

export function refreshInBackground(...sources: Source[]) {
  after(async () => {
    for (const s of sources) {
      try {
        if (!(await isStale(s.id, s.maxAge)) || (await triedWithin(s.id, 15 * 60 * 1000))) continue
        await markTried(s.id)
        await s.run()
        // What the import changed is shared between visitors: drop those copies so the next one loads fresh.
        const tags = tagsOf(s.id)
        if (tags.length) await expireShared(tags)
      } catch (e) {
        console.error(`[refresh] ${s.id}:`, e instanceof Error ? e.message : e)
      }
    }
  })
}
