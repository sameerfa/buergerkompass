import { todayIso } from "@workspace/shared-kernel"

import { cached, handle, readArea } from "@/lib/server/http"
import { loadProjekte, overviewOf } from "@/lib/server/projekte"

export const maxDuration = 300

/** Home screen ("Vor deiner Tür"): only what the overview shows. `since` = day of the last visit, if any. */
export async function GET(req: Request) {
  return handle(async () => {
    const url = new URL(req.url)
    const raw = url.searchParams.get("since")
    const since = raw && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null
    const d = await loadProjekte(readArea(url))
    return cached(overviewOf(d, since, todayIso()), d.stand ? undefined : 0)
  })
}
