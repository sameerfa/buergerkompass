import { cached, handle, readArea } from "@/lib/server/http"
import { withoutHousekeeping } from "@/lib/overview"
import { loadProjekte } from "@/lib/server/projekte"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

/** The full list with filters ("Alle Vorgänge"). The home screen uses ./overview. */
export async function GET(req: Request) {
  return handle(async () => {
    const d = await loadProjekte(readArea(new URL(req.url)))
    return cached({ ...d, papers: withoutHousekeeping(d.papers) }, d.stand ? undefined : 0)
  })
}
