import { channelsFor, surveysFor } from "@workspace/participation"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"

import { cached, handle, readArea } from "@/lib/server/http"

export async function GET(req: Request) {
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [surveys, projects, stand] = await Promise.all([
      surveysFor({ lat: a.lat, lon: a.lon, bezirk: a.bezirk }),
      projectsFor({ lat: a.lat, lon: a.lon, scope: "near", bezirk: a.bezirk }),
      standOf("participation:"),
    ])
    const plans = projects.items.filter((i) => i.id.startsWith("bp:") && i.stage === "planned")
    return cached({
      live: surveys.live,
      ended: surveys.ended,
      plans,
      channels: channelsFor(a.bezirk, a.stadtteil),
      stand: stand?.toISOString() ?? null,
    })
  })
}
