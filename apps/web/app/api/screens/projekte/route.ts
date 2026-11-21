import { papersFor } from "@workspace/decisions"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.bezirke, SOURCES.baustellen, SOURCES.bplaene, SOURCES.projectDrafts, SOURCES.paperDrafts)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [projects, papers, stand] = await Promise.all([
      projectsFor({ lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk }),
      a.street ? papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street }) : Promise.resolve([]),
      standOf("projects:"),
    ])
    return cached({ items: projects.items, nextUp: projects.nextUp, papers, stand: stand?.toISOString() ?? null }, stand ? undefined : 0)
  })
}
