import "server-only"

import { imprintDetails, type ImprintDetails } from "@workspace/db/ops"

import { imprintProblem } from "@/lib/imprint"
import { shared } from "@/lib/server/shared"

/**
 * The legal notice's details, or null when they are missing or incomplete. Uses the shared cache, so a
 * database outage serves the last good copy. A missing row throws inside the load and so is never cached.
 */
export async function loadImprint(): Promise<ImprintDetails | null> {
  try {
    return await shared("ops:imprint", "imprint", async () => {
      const row = await imprintDetails()
      const problem = imprintProblem(row)
      if (!row || problem) throw new Error(problem ?? "no row")
      return row
    })
  } catch (e) {
    console.error("[imprint] not shown:", e instanceof Error ? e.message : e)
    return null
  }
}
