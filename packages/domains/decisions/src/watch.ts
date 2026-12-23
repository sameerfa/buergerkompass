// "Beobachten" (These 12, Stufe 3): the current state of matters someone follows. The list of followed matters
// stays on the device; the app sends only the matter ids and compares the answer with what it saw last.

import { inArray } from "drizzle-orm"
import { db } from "@workspace/db"
import type { Localized } from "@workspace/shared-kernel"

import { trackOf } from "./kinds"
import { resultLabel, resultsOf } from "./outcomes"
import { papers } from "./schema"
import { eventsIn, groupPapers, leadOf, stepLabelOf } from "./vorgang"

export type WatchState = {
  id: string
  title: string
  bezirk: string | null
  /** Papers in the matter and votes on them now; more than last time means something happened. */
  count: number
  latest: { label: Localized; date: string | null; url: string }
}

/** State of each followed matter (by its lead paper's id). Unknown ids are left out. */
export async function watchState(ids: string[]): Promise<WatchState[]> {
  if (!ids.length) return []
  const leads = await db().select({ id: papers.id, bezirk: papers.bezirk }).from(papers).where(inArray(papers.id, ids))
  const bezirke = [...new Set(leads.map((l) => l.bezirk).filter((b): b is string => Boolean(b)))]
  const rows = bezirke.length ? await db().select().from(papers).where(inArray(papers.bezirk, bezirke)) : []
  const groups = groupPapers(rows)
  const out: WatchState[] = []
  for (const id of ids) {
    const g = groups.find((x) => x.some((r) => r.id === id))
    if (!g) continue
    const sorted = [...g].sort((a, b) => (a.publishedAt?.getTime() ?? 0) - (b.publishedAt?.getTime() ?? 0))
    const lead = leadOf(g)
    const last = sorted[sorted.length - 1]!
    const lastDay = last.publishedAt?.toISOString().slice(0, 10) ?? ""
    const vote = resultsOf(g, lead).at(-1)
    out.push({
      id,
      title: lead.short?.de ?? lead.title,
      bezirk: lead.bezirk,
      count: eventsIn(g),
      latest:
        vote && vote.date >= lastDay
          ? { label: resultLabel(vote), date: vote.date, url: vote.paper }
          : { label: stepLabelOf(trackOf(last.kind), last.title), date: lastDay || null, url: last.id },
    })
  }
  return out
}
