import { bezirkActivity } from "@workspace/decisions"
import { votesByTopic } from "@workspace/parliament"
import { BEZIRKE, TOPICS } from "@workspace/shared-kernel"
import { APP_TOPIC, listMps, mpsFor, partyCards, partyKey, seatsByParty, topicSource, TOPIC_LABELS, TOPIC_ORDER, type PartyKey } from "@workspace/representation"

import { refreshInBackground, SOURCES } from "@/lib/server/refresh"
import { cached, handle } from "@/lib/server/http"
import { sharedDecisions } from "@/lib/server/shared"

// Long enough for the background refresh (after()) to finish an import.
export const maxDuration = 300

export async function GET(req: Request) {
  refreshInBackground(SOURCES.mandates)
  return handle(async () => {
    const q = new URL(req.url).searchParams
    const wkBu = q.get("wkBu")?.slice(0, 4) || null
    const bezirk = (BEZIRKE as readonly string[]).find((b) => b === q.get("bezirk")) ?? null
    const [mps, mpsList, seats, activity, votes] = await Promise.all([
      mpsFor(wkBu),
      listMps(),
      seatsByParty(),
      // Optional: the screen still works if the Bezirk feed is down.
      bezirk ? bezirkActivity(bezirk).catch(() => null) : null,
      sharedDecisions().then((all) => votesByTopic(8, all)).catch((e) => {
        console.error("[parteien] parliament:", e)
        return null
      }),
    ])
    const mine = new Set(mps.map((m) => partyKey(m.party ?? null)).filter((k): k is PartyKey => k !== null))
    // Grouped by the app's topics; each group holds one block per source topic.
    const topics = TOPICS.map((key) => ({
      key,
      blocks: TOPIC_ORDER.filter((k) => APP_TOPIC[k] === key).map((k) => ({
        key: k,
        label: TOPIC_LABELS[k],
        source: topicSource(k),
        cards: partyCards(k, seats, mine),
      })),
    })).filter((g) => g.blocks.length > 0)
    return cached({ mps, mpsList, topics, bezirk: activity && bezirk ? { name: bezirk, ...activity } : null, votes }, mps.length ? 3600 : 0)
  })
}
