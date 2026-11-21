import { mpsFor, partyCards, partyKey, seatsByParty, topicSource, TOPIC_LABELS, TOPIC_ORDER, type PartyKey } from "@workspace/representation"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle } from "@/lib/server/http"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.mandates)
  return handle(async () => {
    const wkBu = new URL(req.url).searchParams.get("wkBu")?.slice(0, 4) || null
    const [mps, seats] = await Promise.all([mpsFor(wkBu), seatsByParty()])
    const mine = new Set(mps.map((m) => partyKey(m.party ?? null)).filter((k): k is PartyKey => k !== null))
    const topics = TOPIC_ORDER.map((key) => ({ key, label: TOPIC_LABELS[key], source: topicSource(key), cards: partyCards(key, seats, mine) }))
    return cached({ mps, topics }, mps.length ? 3600 : 0)
  })
}
