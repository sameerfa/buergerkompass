import { after } from "next/server"
import { streetIndex } from "@workspace/area"
import { papersFor } from "@workspace/decisions"
import { decisionsFor } from "@workspace/parliament"
import { planHearings } from "@workspace/participation"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"
import { todayIso, type ListItem } from "@workspace/shared-kernel"

import { meetingsSource, refreshInBackground, SOURCES } from "@/lib/server/refresh"
import type { readArea } from "@/lib/server/http"

import type { Projekte } from "@/lib/overview"
import { keyOfPlan, withCanJoin } from "@/lib/plan-participation"

export { overviewOf, slimOverview, type Overview, type Projekte } from "@/lib/overview"

/** Everything the Projekte list shows for an area: projects, Bezirk papers, Bürgerschaft decisions. */
const SLOW_MS = 500

export async function loadProjekte(a: ReturnType<typeof readArea>): Promise<Projekte> {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.verkehr, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  refreshInBackground(meetingsSource(a.bezirk))
  // Everything starts at once; only the papers wait for the street register, and the plan hearings for the projects.
  // Optional: without the street register, papers simply get no pin.
  const t0 = Date.now()
  const ms: Record<string, number> = {}
  const timed = <T,>(name: string, p: Promise<T>): Promise<T> => p.finally(() => (ms[name] = Date.now() - t0))
  const locating = timed("streets", streetIndex().catch(() => undefined))
  // Without a street (only a Bezirk picked) the point is the Bezirksamt: no distances, nothing "near".
  const projecting = timed("projects", projectsFor({ lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk, exact: Boolean(a.street) }))
  const [projects, known, papers, parliament, stand, locate] = await Promise.all([
    projecting,
    // "Kann ich mitreden?" on plans in progress. Optional: without it the plan shows as before.
    projecting.then((p) => {
      const keys = [...new Set(p.items.filter((i) => i.stage === "planned").map(keyOfPlan).filter((k): k is string => Boolean(k)))]
      return planHearings(keys).catch((e) => {
        console.error("[projekte] plan hearings:", e)
        return new Map()
      })
    }),
    // Without a street only the Bezirk feed (papersFor skips the street key).
    timed(
      "papers",
      locating.then((locate) => papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street, locate, later: after }))
    ),
    // Optional: the Bürgerschaft decisions only add to the screen.
    timed(
      "parliament",
      decisionsFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil }).catch((e) => {
        console.error("[projekte] parliament:", e)
        return []
      })
    ),
    standOf("projects:"),
    locating,
  ])
  if (locate && locate.size === 0) refreshInBackground(SOURCES.streetPoints)
  const today = todayIso()
  const out = {
    items: projects.items.map((i) => markNear(withCanJoin(i, known, today))),
    nextUp: projects.nextUp,
    papers: [...papers, ...parliament].map(markNear),
    stand: stand?.toISOString() ?? null,
  }
  // Slow loads say where the time went (ms since start, each part done), so the next bottleneck is visible in the logs.
  const total = Date.now() - t0
  if (total > SLOW_MS) console.log(`[projekte] ${total} ms ${a.scope}/${a.bezirk}`, JSON.stringify(ms))
  return out
}

/**
 * loadProjekte, shared for two minutes per server instance and place. The home overview and the sheet a
 * card opens right after (./item) ask for the same list; the second ask then costs nothing. Concurrent
 * asks share one load.
 */
const SHARED_MS = 2 * 60 * 1000
const SHARED_MAX = 50
const shared = new Map<string, { at: number; data: Promise<Projekte> }>()

export function loadProjekteShared(a: ReturnType<typeof readArea>): Promise<Projekte> {
  const key = JSON.stringify(a)
  const hit = shared.get(key)
  if (hit && Date.now() - hit.at < SHARED_MS) return hit.data
  const data = loadProjekte(a)
  shared.delete(key)
  shared.set(key, { at: Date.now(), data })
  data.catch(() => shared.delete(key))
  // Oldest first in a Map: drop from the front.
  for (const k of shared.keys()) {
    if (shared.size <= SHARED_MAX) break
    shared.delete(k)
  }
  return data
}

/** There's no "In der Nähe" filter any more; what is near you is marked in the list instead. */
function markNear(i: ListItem): ListItem {
  if (i.scope !== "near" || i.view.badges?.includes("near")) return i
  return { ...i, view: { ...i.view, badges: ["near", ...(i.view.badges ?? [])] } }
}
