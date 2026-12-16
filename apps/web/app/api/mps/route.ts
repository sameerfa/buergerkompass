import { contactMps } from "@workspace/representation"

import { cached, handle } from "@/lib/server/http"

// The sitting Bürgerschaft MPs of one Wahlkreis, for "Wen kann ich dazu fragen?" in the sheet.
export async function GET(req: Request) {
  return handle(async () => {
    const wkBu = new URL(req.url).searchParams.get("wkBu")?.slice(0, 4) || null
    return cached({ mps: await contactMps(wkBu) })
  })
}
