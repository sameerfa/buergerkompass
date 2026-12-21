import { todayIso } from "@workspace/shared-kernel"

import { cached, handle, readArea } from "@/lib/server/http"
import { loadProjekteShared, overviewOf, slimOverview } from "@/lib/server/projekte"

export const maxDuration = 300

/**
 * Home screen ("Vor deiner Tür"): only what the overview shows, as slim cards; a card's full view comes
 * from ./item when its sheet opens. `since` = day of the last visit, if any.
 */
export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url)
    const raw = url.searchParams.get("since")
    const since = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null
    const a = readArea(url)
    const d = await loadProjekteShared(a)
    return cached(slimOverview(overviewOf(d, since, todayIso(), a.street ? a : null), a.scope), d.stand ? undefined : 0)
  })
}
