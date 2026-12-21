import { bezirkMotions } from "@workspace/decisions"
import { isoWeek, weeklyGuess } from "@workspace/funding"
import { todayIso } from "@workspace/shared-kernel"

import { motionsGuess, pickGuess, type GrantGuess } from "@/lib/guess"
import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

/** Verstehen: the weekly "Schätz mal" question, a grant or the motions of the Bezirksversammlung. */
export async function GET(req: Request) {
  refreshInBackground(SOURCES.grants)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const today = todayIso()
    // Both optional: without one, the week takes the other; without both, no card.
    const [grant, counts] = await Promise.all([
      weeklyGuess(a.bezirk, today).catch(() => null),
      bezirkMotions(a.bezirk).catch(() => ({})),
    ])
    const guess = pickGuess(isoWeek(today), grant ? ({ kind: "grant", ...grant } satisfies GrantGuess) : null, motionsGuess(counts, a.bezirk, today))
    return cached({ guess }, guess ? 3600 : 0)
  })
}
