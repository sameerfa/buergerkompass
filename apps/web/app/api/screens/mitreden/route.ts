import { channelsFor, guide, hearingsFor, surveysFor, volkFor } from "@workspace/participation"
import { projectDistances, projectsFrom } from "@workspace/projects"
import { planKey } from "@workspace/shared-kernel/text-rules"
import { standOf } from "@workspace/db/ops"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"
import { sharedProjectRows } from "@/lib/server/shared"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.hearings, SOURCES.volk, SOURCES.dipas, SOURCES.bplaene)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [hearings, volk, surveys, projects, stand] = await Promise.all([
      hearingsFor({ lat: a.lat, lon: a.lon, bezirk: a.bezirk }),
      volkFor().catch(() => ({ live: [], other: [] })),
      surveysFor({ lat: a.lat, lon: a.lon, bezirk: a.bezirk }),
      Promise.all([sharedProjectRows(), projectDistances(a.lat, a.lon)]).then(([rows, dist]) =>
        projectsFrom(rows, { lat: a.lat, lon: a.lon, scope: "near", bezirk: a.bezirk, exact: Boolean(a.street) }, dist)
      ),
      standOf("participation:"),
    ])
    // A plan whose draft is open for comments shows once, as a deadline, not again under "Pläne in Arbeit".
    const open = new Set(hearings.map((h) => planKey(h.view.title)))
    const plans = projects.items.filter((i) => i.id.startsWith("bp:") && i.stage === "planned" && !open.has(planKey(i.view.title)))
    return cached({
      // Deadlines near you first (soonest end first), then citywide Volksabstimmungen, then online surveys.
      live: [...hearings, ...volk.live, ...surveys.live],
      ended: [...volk.other, ...surveys.ended],
      plans,
      channels: channelsFor(a.bezirk, a.stadtteil),
      guide: guide(a.bezirk),
      stand: stand?.toISOString() ?? null,
    }, stand ? undefined : 0)
  })
}
