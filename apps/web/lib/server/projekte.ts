import { after } from "next/server"
import { isStreet } from "@workspace/area"
import { papersFor, type FeedKey } from "@workspace/decisions"
import { decisionsFor, isStadtteil } from "@workspace/parliament"
import { planHearings } from "@workspace/participation"
import { projectDistances, projectsFrom } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"
import { todayIso, type ListItem } from "@workspace/shared-kernel"

import { meetingsSource, refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { expireShared, papersShare, sharedDecisions, sharedProjectRows, sharedStreetIndex } from "@/lib/server/shared"
import type { readArea } from "@/lib/server/http"

import type { Projekte } from "@/lib/overview"
import { keyOfPlan, withCanJoin } from "@/lib/plan-participation"

export { overviewOf, slimOverview, type Overview, type Projekte } from "@/lib/overview"

/** Everything the Projekte list shows for an area: projects, Bezirk papers, Bürgerschaft decisions. */
const SLOW_MS = 500

/** Old feeds refresh after the response; once they're in, the shared copies are dropped so the next visitor sees them. */
const refreshPapersLater = (run: () => Promise<unknown>) =>
  after(async () => {
    await run()
    await expireShared(["papers"])
  })

const isRealPlace = async (k: FeedKey) => (k.kind === "street" ? isStreet(k.value) : k.kind === "quarter" ? isStadtteil(k.value) : true)

export async function loadProjekte(a: ReturnType<typeof readArea>): Promise<Projekte> {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.verkehr, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  refreshInBackground(meetingsSource(a.bezirk))
  // Everything starts at once; only the papers wait for the street register, and the plan hearings for the projects.
  // Optional: without the street register, papers simply get no pin.
  const t0 = Date.now()
  const ms: Record<string, number> = {}
  const timed = <T,>(name: string, p: Promise<T>): Promise<T> => p.finally(() => (ms[name] = Date.now() - t0))
  const locating = timed("streets", sharedStreetIndex().catch(() => undefined))
  // Without a street (only a Bezirk picked) the point is the Bezirksamt: no distances, nothing "near".
  const projecting = timed(
    "projects",
    Promise.all([sharedProjectRows(), projectDistances(a.lat, a.lon)]).then(([rows, dist]) =>
      projectsFrom(rows, { lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk, exact: Boolean(a.street) }, dist)
    )
  )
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
      locating.then((locate) =>
        papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street, locate, known: isRealPlace, later: refreshPapersLater, share: papersShare })
      )
    ),
    // Optional: the Bürgerschaft decisions only add to the screen.
    timed(
      "parliament",
      sharedDecisions().then((all) => decisionsFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil }, all)).catch((e) => {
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
