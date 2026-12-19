import { baustellenOf } from "@/lib/baustellen"
import { cached, handle, readArea } from "@/lib/server/http"
import { loadProjekte } from "@/lib/server/projekte"

export const maxDuration = 300

/** "Baustellen und Bebauungspläne": only construction sites and plans of the area, nearest first. */
export async function GET(req: Request) {
  return handle(async () => {
    const d = await loadProjekte(readArea(new URL(req.url)))
    return cached(baustellenOf(d), d.stand ? undefined : 0)
  })
}
