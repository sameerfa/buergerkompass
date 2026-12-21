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

export { overviewOf, type Overview, type Projekte } from "@/lib/overview"

/** Everything the Projekte list shows for an area: projects, Bezirk papers, Bürgerschaft decisions. */
export async function loadProjekte(a: ReturnType<typeof readArea>): Promise<Projekte> {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  refreshInBackground(meetingsSource(a.bezirk))
  // Everything starts at once; only the papers wait for the street register, and the plan hearings for the projects.
  // Optional: without the street register, papers simply get no pin.
  const locating = streetIndex().catch(() => undefined)
  const projecting = projectsFor({ lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk })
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
    a.street
      ? locating.then((locate) => papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street, locate, later: after }))
      : Promise.resolve([]),
    // Optional: the Bürgerschaft decisions only add to the screen.
    decisionsFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil }).catch((e) => {
      console.error("[projekte] parliament:", e)
      return []
    }),
    standOf("projects:"),
    locating,
  ])
  if (locate && locate.size === 0) refreshInBackground(SOURCES.streetPoints)
  const today = todayIso()
  return {
    items: projects.items.map((i) => markNear(withCanJoin(i, known, today))),
    nextUp: projects.nextUp,
    papers: [...papers, ...parliament].map(markNear),
    stand: stand?.toISOString() ?? null,
  }
}

/** There's no "In der Nähe" filter any more; what is near you is marked in the list instead. */
function markNear(i: ListItem): ListItem {
  if (i.scope !== "near" || i.view.badges?.includes("near")) return i
  return { ...i, view: { ...i.view, badges: ["near", ...(i.view.badges ?? [])] } }
}
