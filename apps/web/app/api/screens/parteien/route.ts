import { mpsFor, partyCards, partyKey, seatsByParty, topicSource, TOPIC_LABELS, TOPIC_ORDER, type PartyKey } from "@workspace/representation"

import { cached, handle } from "@/lib/server/http"

export async function GET(req: Request) {
  return handle(async () => {
    const wkBu = new URL(req.url).searchParams.get("wkBu")?.slice(0, 4) || null
    const [mps, seats] = await Promise.all([mpsFor(wkBu), seatsByParty()])
    const mine = new Set(mps.map((m) => partyKey(m.party ?? null)).filter((k): k is PartyKey => k !== null))
    const topics = TOPIC_ORDER.map((key) => ({ key, label: TOPIC_LABELS[key], source: topicSource(key), cards: partyCards(key, seats, mine) }))
    return cached({ mps, topics }, 3600)
  })
}
