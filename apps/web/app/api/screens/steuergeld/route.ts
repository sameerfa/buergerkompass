import { districtBreakdown, districtTotals, localGrants, weeklyGuess } from "@workspace/funding"
import { todayIso } from "@workspace/shared-kernel"
import { standOf } from "@workspace/db/ops"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Budget split and tax maths run on the phone (salary never leaves it); this only serves grants
// (plus the weekly "Schätz mal" question on Heute, built from one of them).
// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.grants)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [district, breakdown, local, guess, stand] = await Promise.all([
      districtTotals(a.bezirk),
      districtBreakdown(a.bezirk),
      localGrants({ stadtteil: a.stadtteil, street: a.street }),
      weeklyGuess(a.bezirk, todayIso()),
      standOf("funding:"),
    ])
    return cached({ district, breakdown, local, guess, stand: stand?.toISOString() ?? null }, stand ? 3600 : 0)
  })
}
