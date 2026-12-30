import { NextResponse } from "next/server"
import type { Ref } from "@workspace/shared-kernel"

import { readerAllowed } from "@/lib/reader"
import { handle } from "@/lib/server/http"
import { officialUrlFor, sourceView } from "@/lib/server/source"

export const maxDuration = 60

const DOMAINS: Ref["domain"][] = ["projects", "decisions", "parliament", "participation", "representation", "funding"]
const CACHE = { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" }

/**
 * A source, readable inside the bottom sheet:
 * - an item's own page by ref: ?domain=projects&id=bs:123 (the server looks up the URL it stored)
 * - a plain link the app shows: ?url=https://… , fetched only from the sites in READER_HOSTS
 */
export async function GET(req: Request) {
  return handle(async () => {
    const q = new URL(req.url).searchParams
    const link = q.get("url")
    if (link) {
      const url = link.slice(0, 1000)
      // Never fetch a site we don't link to ourselves: the reader then only offers the browser.
      if (!readerAllowed(url)) return NextResponse.json({ url, title: null, summary: null, text: null, status: "unavailable", verbatimOnly: false }, { headers: CACHE })
      return NextResponse.json(await sourceView(url), { headers: CACHE })
    }
    const domain = q.get("domain") as Ref["domain"] | null
    const id = q.get("id")?.slice(0, 500)
    if (!domain || !DOMAINS.includes(domain) || !id) return NextResponse.json({ error: "bad ref" }, { status: 400 })
    const url = await officialUrlFor({ domain, id })
    if (!url) return NextResponse.json({ error: "no source" }, { status: 404 })
    // Minutes of a sitting open at the Drucksache the step is about ("protocol:<url>|23/5967").
    const focus = domain === "parliament" && id.startsWith("protocol:") ? id.split("|")[1] : undefined
    return NextResponse.json(await sourceView(url, { focus, stored: true }), { headers: CACHE })
  })
}
