import { papersFor } from "@workspace/decisions"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"

import { cached, handle, readArea } from "@/lib/server/http"

export async function GET(req: Request) {
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [projects, papers, stand] = await Promise.all([
      projectsFor({ lat: a.lat, lon: a.lon, scope: a.scope, bezirk: a.bezirk }),
      a.street ? papersFor({ scope: a.scope, bezirk: a.bezirk, stadtteil: a.stadtteil, street: a.street }) : Promise.resolve([]),
      standOf("projects:"),
    ])
    return cached({ items: projects.items, nextUp: projects.nextUp, papers, stand: stand?.toISOString() ?? null })
  })
}
