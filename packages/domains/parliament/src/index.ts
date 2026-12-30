import { and, desc, eq, inArray, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import type { ListItem, Scope, TopicKey, Vote } from "@workspace/shared-kernel"

import { shownResult } from "./filters"
import { papers, protocols, results } from "./schema"
import { FACTIONS, ownersOf, stepOf, toDecisionItem, voteOf, type DecisionIn, type ResultIn } from "./view"

export { papers, protocols, results } from "./schema"
export { parseOutcome, type Faction, type Outcome, type OutcomeKind } from "./outcome"
export { parldokUrl, pdfPages } from "./drucksache"
export { FACTIONS } from "./view"
export { isStadtteil } from "./places"
export type { DecisionIn } from "./view"

type Me = { scope: Scope; bezirk: string | null; stadtteil: string | null }

/** All shown decisions of the last year, grouped per paper, with paper drafts and Senate reports. */
/** All shown decisions of the last year, the same for every visitor (the app shares this between screens). */
export async function loadDecisions(): Promise<DecisionIn[]> {
  const rows = await db()
    .select({
      drucksache: results.drucksache,
      protocolId: results.protocolId,
      session: protocols.session,
      sittingOn: protocols.sittingOn,
      title: results.title,
      submitter: results.submitter,
      part: results.part,
      kind: results.kind,
      unanimous: results.unanimous,
      yes: results.yes,
      no: results.no,
      abstain: results.abstain,
      committee: results.committee,
      report: results.report,
      understood: results.understood,
      raw: results.raw,
    })
    .from(results)
    .innerJoin(protocols, eq(protocols.id, results.protocolId))
    .where(and(shownResult, sql`${protocols.sittingOn} > now() - interval '12 months'`))
    .orderBy(desc(protocols.session), results.seq)
    .limit(4000)
  const groups = new Map<string, ResultIn[]>()
  for (const r of rows) {
    const list = groups.get(r.drucksache!) ?? []
    list.push(r)
    groups.set(r.drucksache!, list)
  }
  const ids = [...groups.keys()]
  if (!ids.length) return []
  const [paperRows, reportRows] = await Promise.all([
    // Only what the view reads (PaperIn). `points` and `reasons` are ingest inputs and make up most of the table (≈22 MB).
    db()
      .select({
        id: papers.id,
        kind: papers.kind,
        date: papers.date,
        factions: papers.factions,
        short: papers.short,
        about: papers.about,
        forYou: papers.forYou,
        next: papers.next,
        parts: papers.parts,
        places: papers.places,
        reviewed: papers.reviewed,
        // The view only tests the Petitum for "a request to the Senate" (badgeOf). The test runs here, so the
        // full text (≈9 MB over all papers) stays in the database; badgeOf sees the phrase or nothing.
        petitum: sql<string | null>`case when ${papers.petitum} ~* 'senat wird ersucht|ersucht den senat' then 'Der Senat wird ersucht' end`,
      })
      .from(papers)
      .where(inArray(papers.id, ids)),
    db()
      .select({ drucksache: results.drucksache, answers: results.answers, sittingOn: protocols.sittingOn })
      .from(results)
      .innerJoin(protocols, eq(protocols.id, results.protocolId))
      .where(sql`${results.answers} && ${sql.raw(`ARRAY[${ids.map((i) => `'${i.replace(/[^0-9/]/g, "")}'`).join(",")}]::text[]`)}`),
  ])
  const paperBy = new Map(paperRows.map((p) => [p.id, p]))
  return ids.map((id) => ({
    drucksache: id,
    rows: groups.get(id)!,
    paper: paperBy.get(id) ?? null,
    reports: reportRows
      .filter((r) => r.answers.includes(id) && r.drucksache)
      .map((r) => ({ drucksache: r.drucksache!, sittingOn: r.sittingOn })),
  }))
}

/** Bürgerschaft decisions for the Projekte screen: city-wide ones only under "Hamburg". */
export async function decisionsFor(me: Me, loaded?: DecisionIn[]): Promise<ListItem[]> {
  const all = (loaded ?? (await loadDecisions())).map((d) => toDecisionItem(d, me))
  const keep = (s: Scope) => (me.scope === "city" ? true : me.scope === "bezirk" ? s !== "city" : s === "near")
  return all.filter((i) => keep(i.scope)).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))
}

export type FactionVote = Vote | "mixed" | null
export type VoteRow = { item: ListItem; votes: Record<string, FactionVote>; own: string[] }

/** Per topic, the latest decided papers with each faction's vote. All factions the same way, no counts. */
export async function votesByTopic(perTopic = 8, loaded?: DecisionIn[]): Promise<Partial<Record<TopicKey, VoteRow[]>>> {
  const out: Partial<Record<TopicKey, VoteRow[]>> = {}
  const decisions = (loaded ?? (await loadDecisions())).filter((d) => stepOf(d.rows) === "entschieden")
  const rows = decisions
    .map((d) => {
      const item = toDecisionItem(d, { bezirk: null, stadtteil: null })
      const top = Math.max(...d.rows.map((r) => r.session))
      const voted = d.rows.filter((r) => r.session === top && (r.kind === "angenommen" || r.kind === "abgelehnt") && r.understood)
      const votes: Record<string, FactionVote> = {}
      for (const f of FACTIONS) {
        const vs = [...new Set(voted.map((r) => voteOf(r, f.key)).filter((v): v is Vote => v !== null))]
        votes[f.key] = vs.length === 0 ? null : vs.length === 1 ? vs[0]! : "mixed"
      }
      const own = ownersOf(d.rows.find((r) => r.submitter)?.submitter ?? null, d.paper?.factions ?? [])
      return { item, votes, own }
    })
    .filter((r) => Object.values(r.votes).some((v) => v !== null))
    .sort((a, b) => (b.item.date ?? "").localeCompare(a.item.date ?? ""))
  for (const r of rows)
    for (const t of r.item.topics ?? []) {
      const list = (out[t] ??= [])
      if (list.length < perTopic) list.push(r)
    }
  return out
}
