import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchWithRetry } from "@workspace/db/http"
import { track } from "@workspace/db/ops"
import { draftMatter, hasDrafts, MATTER_DRAFT_VERSION, type MatterDraft, type MatterPaper } from "@workspace/drafts"

import { glossaryKind, trackOf } from "./kinds"
import { dueForResult, finalOf, resultLines, resultsOf, votesChanged } from "./outcomes"
import { readPage } from "./page"
import { matters, papers } from "./schema"
import { groupPapers, leadOf, stepLabelOf, stepOfGroup, voteReported } from "./vorgang"

export { stepOfGroup } from "./vorgang"

type Row = typeof papers.$inferSelect

/** Before a draft: reads the page unless its text is stored. A failed read is not retried for a week. */
export async function fetchBody(r: Row): Promise<Row> {
  if (r.bodyAt && (r.body || Date.now() - r.bodyAt.getTime() < 7 * 86400000)) return r
  return readPaper(r)
}

/** Reads the paper's page on bv-hh.de and stores its text and results. After a failed read the stored ones stay. */
async function readPaper(r: Row): Promise<Row> {
  try {
    const res = await fetchWithRetry(r.id, { headers: { accept: "text/html" } }, 2, 15_000)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const page = readPage(await res.text(), r.kind)
    const now = new Date()
    const set = {
      body: page.text || r.body,
      plain: page.plain,
      sessions: page.sessions,
      outcomes: page.outcomes,
      outcomeAt: votesChanged(r.outcomes, page.outcomes) ? now : r.outcomeAt,
      bodyAt: now,
    }
    await db().update(papers).set(set).where(eq(papers.id, r.id))
    return { ...r, ...set }
  } catch (e) {
    console.error("[decisions] page read failed:", r.id, e instanceof Error ? e.message : e)
    await db().update(papers).set({ bodyAt: new Date() }).where(eq(papers.id, r.id))
    return r
  }
}

const MAX_PAGES_PER_RUN = 300

/**
 * Nightly, before the drafts: reads the pages of undecided matters again, because a vote and its minutes come
 * after the paper was first read. Recent papers first; one page at a time with a pause (bv-hh is a volunteer's site).
 */
export async function refreshOutcomes(opts: { budgetMs?: number } = {}) {
  const until = Date.now() + (opts.budgetMs ?? 240_000)
  return track("decisions:outcomes", async () => {
    const rows = await db()
      .select({ id: papers.id, number: papers.number, title: papers.title, kind: papers.kind, bezirk: papers.bezirk, excerpt: papers.excerpt, publishedAt: papers.publishedAt, bodyAt: papers.bodyAt, outcomes: papers.outcomes })
      .from(papers)
      .where(and(sql`${papers.publishedAt} > now() - interval '18 months'`, sql`${papers.id} like 'https://bv-hh.de/%'`))
    const now = Date.now()
    const due = groupPapers(rows)
      .filter((g) => !finalOf(resultsOf(g, leadOf(g))))
      .flat()
      .filter((r) => dueForResult(r, now))
      .sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
      .slice(0, MAX_PAGES_PER_RUN)
    let n = 0
    for (const { id } of due) {
      if (Date.now() > until) break
      const [r] = await db().select().from(papers).where(eq(papers.id, id))
      if (r) await readPaper(r)
      n++
      await new Promise((ok) => setTimeout(ok, 300))
    }
    return n
  })
}

export function matterPapers(group: Row[]): MatterPaper[] {
  return group.map((r) => {
    const t = trackOf(r.kind)
    const kind = t === "info" ? stepLabelOf(t, r.title).de : (glossaryKind(r.kind)?.label.de ?? r.kind ?? "Papier")
    return {
      number: r.number,
      kind,
      date: r.publishedAt?.toISOString().slice(0, 10) ?? null,
      title: r.title,
      text: r.body ?? r.excerpt ?? "",
      sessions: r.sessions ?? [],
      results: resultLines(r.outcomes),
    }
  })
}

/** Reads missing pages, then drafts. Does not store the draft (the test set uses this too). */
export async function draftGroup(group: Row[]): Promise<MatterDraft | null> {
  const full = []
  for (const r of group) full.push(await fetchBody(r))
  return draftMatter({ bezirk: group[0]!.bezirk, step: stepOfGroup(full), result: finalOf(resultsOf(full, leadOf(full)))?.kind, voteReported: voteReported(full), papers: matterPapers(full) })
}

/** The matter a paper belongs to, from all stored papers of its Bezirk. */
export async function groupOf(paperId: string): Promise<Row[] | null> {
  const [p] = await db().select().from(papers).where(eq(papers.id, paperId))
  if (!p) return null
  const rows = p.bezirk ? await db().select().from(papers).where(eq(papers.bezirk, p.bezirk)) : [p]
  return groupPapers(rows).find((g) => g.some((r) => r.id === paperId)) ?? [p]
}

const MAX_MATTERS_PER_RUN = 48
const PARALLEL = 6

/**
 * Nightly: drafts matters that are new, have grown (a new reply), were voted on since, or were drafted by an
 * older prompt. Voted ones first (their text still says "würde"), then newest activity first; the backlog clears over a few nights.
 */
export async function draftMatters() {
  if (!hasDrafts()) return { id: "decisions:matters", ok: true, skipped: true }
  return track("decisions:matters", async () => {
    const started = Date.now()
    // Light columns for grouping; full rows (with page text) only for the matters drafted now.
    const rows = await db()
      .select({ id: papers.id, number: papers.number, title: papers.title, kind: papers.kind, bezirk: papers.bezirk, excerpt: papers.excerpt, publishedAt: papers.publishedAt, outcomeAt: papers.outcomeAt })
      .from(papers)
      .where(sql`${papers.publishedAt} > now() - interval '4 years'`)
      .orderBy(desc(papers.publishedAt))
    type Light = (typeof rows)[number]
    const byBezirk = new Map<string, Light[]>()
    for (const r of rows) byBezirk.set(r.bezirk ?? "", [...(byBezirk.get(r.bezirk ?? "") ?? []), r])
    const groups = [...byBezirk.values()].flatMap((b) => groupPapers(b))
    const stored = new Map((await db().select({ id: matters.id, members: matters.members, v: matters.draftVersion, reviewed: matters.reviewed, draftedAt: matters.draftedAt }).from(matters)).map((m) => [m.id, m]))
    const voted = (g: Light[]) => {
      const m = stored.get(leadOf(g).id)
      return Boolean(m && !m.reviewed && g.some((r) => r.outcomeAt && r.outcomeAt > m.draftedAt))
    }
    const todo = groups
      .filter((g) => {
        const m = stored.get(leadOf(g).id)
        if (!m) return true
        if (m.reviewed) return false
        return m.v < MATTER_DRAFT_VERSION || voted(g) || m.members.join() !== g.map((r) => r.id).join()
      })
      .sort((a, b) => Number(voted(b)) - Number(voted(a)) || (b[b.length - 1]!.publishedAt?.getTime() ?? 0) - (a[a.length - 1]!.publishedAt?.getTime() ?? 0))
      .slice(0, MAX_MATTERS_PER_RUN)
    const ids = todo.flatMap((g) => g.map((r) => r.id))
    const full = new Map((ids.length ? await db().select().from(papers).where(inArray(papers.id, ids)) : []).map((r) => [r.id, r]))
    let n = 0
    for (let i = 0; i < todo.length; i += PARALLEL) {
      // Leave room for the cron's other steps.
      if (Date.now() - started > 170_000) break
      const done = await Promise.all(
        todo.slice(i, i + PARALLEL).map(async (light) => {
          const g = light.map((r) => full.get(r.id)!).filter(Boolean)
          if (!g.length) return 0
          const d = await draftGroup(g)
          if (!d) return 0
          const row = {
            id: leadOf(g).id,
            members: g.map((r) => r.id),
            title: d.title,
            badge: d.badge,
            about: d.about,
            forYou: d.forYou,
            next: d.next,
            more: d.more,
            dropped: d.dropped,
            draftVersion: MATTER_DRAFT_VERSION,
            draftedAt: new Date(),
          }
          await db().insert(matters).values(row).onConflictDoUpdate({ target: matters.id, set: row })
          return 1
        })
      )
      n += done.reduce<number>((a, b) => a + b, 0)
    }
    return n
  })
}

export type MatterRow = typeof matters.$inferSelect

/** Stored drafts for these lead papers. Only drafts whose title passed the checks. */
/** Every matter text that passed the checks, for the app to share between visitors (a few hundred rows). */
export async function allMatters(): Promise<MatterRow[]> {
  const rows = await db().select().from(matters)
  return rows.filter((m) => m.title && m.about)
}

export async function mattersFor(leadIds: string[]): Promise<Map<string, MatterRow>> {
  if (!leadIds.length) return new Map()
  const rows = await db().select().from(matters).where(inArray(matters.id, leadIds))
  return new Map(rows.filter((m) => m.title && m.about).map((m) => [m.id, m]))
}

