import { streetIndex } from "@workspace/area"
import { papersFor } from "@workspace/decisions"
import { decisionsFor } from "@workspace/parliament"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"

import { meetingsSource, refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  return handle(async () => {
    const a = readArea(new URL(req.url))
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
    return cached({ items: projects.items, nextUp: projects.nextUp, papers: [...papers, ...parliament], stand: stand?.toISOString() ?? null }, stand ? undefined : 0)
  })
}
