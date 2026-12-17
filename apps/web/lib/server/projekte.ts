import { streetIndex } from "@workspace/area"
import { papersFor } from "@workspace/decisions"
import { decisionsFor } from "@workspace/parliament"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"
import type { ListItem } from "@workspace/shared-kernel"

import { meetingsSource, refreshInBackground, SOURCES } from "@/lib/server/refresh"
import type { readArea } from "@/lib/server/http"

import type { Projekte } from "@/lib/overview"

export { overviewOf, type Overview, type Projekte } from "@/lib/overview"

/** Everything the Projekte list shows for an area: projects, Bezirk papers, Bürgerschaft decisions. */
export async function loadProjekte(a: ReturnType<typeof readArea>): Promise<Projekte> {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  refreshInBackground(meetingsSource(a.bezirk))
  // Optional: without the street register, papers simply get no pin.
  const locate = await streetIndex().catch(() => undefined)
  if (locate && locate.size === 0) refreshInBackground(SOURCES.streetPoints)
  const [projects, papers, parliament, stand] = await Promise.all([
    projectsFor({ lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk }),
    a.street ? papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street, locate }) : Promise.resolve([]),
    // Optional: the Bürgerschaft decisions only add to the screen.
    decisionsFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil }).catch((e) => {
      console.error("[projekte] parliament:", e)
      return []
    }),
    standOf("projects:"),
  ])
  return {
    items: projects.items.map(markNear),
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
