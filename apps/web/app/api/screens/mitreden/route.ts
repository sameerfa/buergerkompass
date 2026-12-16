import { channelsFor, hearingsFor, surveysFor } from "@workspace/participation"
import { projectsFor } from "@workspace/projects"
import { standOf } from "@workspace/db/ops"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

/** "Lohbrügge 94", "Bebauungsplan Lohbrügge94" → "lohbrügge94". */
function planKey(s: string): string {
  return s.toLowerCase().replace(/bebauungsplan(-entwurf)?|[^\p{L}\d]/gu, "")
}

export async function GET(req: Request) {
  refreshInBackground(SOURCES.hearings, SOURCES.dipas, SOURCES.bplaene)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [hearings, surveys, projects, stand] = await Promise.all([
      hearingsFor({ lat: a.lat, lon: a.lon, bezirk: a.bezirk }),
      surveysFor({ lat: a.lat, lon: a.lon, bezirk: a.bezirk }),
      projectsFor({ lat: a.lat, lon: a.lon, scope: "near", bezirk: a.bezirk }),
      standOf("participation:"),
    ])
    // A plan whose draft is open for comments shows once, as a deadline, not again under "Pläne in Arbeit".
    const open = new Set(hearings.map((h) => planKey(h.view.title)))
    const plans = projects.items.filter((i) => i.id.startsWith("bp:") && i.stage === "planned" && !open.has(planKey(i.view.title)))
    return cached({
      // Deadlines first (soonest end first), then online surveys.
      live: [...hearings, ...surveys.live],
      ended: surveys.ended,
      plans,
      channels: channelsFor(a.bezirk, a.stadtteil),
      stand: stand?.toISOString() ?? null,
    }, stand ? undefined : 0)
  })
}
