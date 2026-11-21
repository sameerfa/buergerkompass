import { districtTotals, localGrants } from "@workspace/funding"
import { standOf } from "@workspace/db/ops"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle, readArea } from "@/lib/server/http"

// Budget split and tax maths run on the phone (salary never leaves it); this only serves grants.
// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.grants)
  return handle(async () => {
    const a = readArea(new URL(req.url))
    const [district, local, stand] = await Promise.all([
      districtTotals(a.bezirk),
      localGrants({ stadtteil: a.stadtteil, street: a.street }),
      standOf("funding:"),
    ])
    return cached({ district, local, stand: stand?.toISOString() ?? null }, stand ? 3600 : 0)
  })
}
