// Daily: archive new protocol PDFs, then read the results of protocols not parsed by the current parser.
import { createHash } from "node:crypto"
import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchText, fetchWithRetry } from "@workspace/db/http"
import { markTried, track, triedWithin } from "@workspace/db/ops"
import { DECISION_DRAFT_VERSION, draftDecision, hasDrafts } from "@workspace/drafts"

import { findProtocolLinks, PROTOCOLS_PAGE, TERM } from "./discover"
import { ANNEX, parldokUrl, pdfText, pointsOf, readPaperText, withoutAnnex } from "./drucksache"
import { ALL_PLACES } from "./places"
import { badgeOf } from "./view"
import { PARSER_VERSION, readProtocol } from "./protocol"
import { shownResult } from "./filters"
import { papers, protocols, results } from "./schema"

export async function archiveProtocols() {
  return track("parliament:protocols", async () => {
    const links = findProtocolLinks(await fetchText(PROTOCOLS_PAGE))
    if (!links.length) throw new Error("no protocol links found on the page (layout changed?)")
    const known = new Set(
      (await db().select({ id: protocols.id }).from(protocols).where(inArray(protocols.id, links.map((l) => l.url)))).map((r) => r.id)
    )
    let n = 0
    for (const l of links) {
      if (known.has(l.url)) continue
      const res = await fetchWithRetry(l.url, {}, 3, 60_000)
      if (!res.ok) throw new Error(`${res.status} for ${l.url}`)
      const pdf = Buffer.from(await res.arrayBuffer())
      if (pdf.subarray(0, 4).toString() !== "%PDF") throw new Error(`not a PDF: ${l.url}`)
      await db()
        .insert(protocols)
        .values({ id: l.url, term: TERM, session: l.session, sittingOn: l.sittingOn, sha256: createHash("sha256").update(pdf).digest("hex"), pdf })
        .onConflictDoNothing()
      n++
    }
    return n
  })
}

/** Reads every protocol the current parser hasn't read yet. Replaces that protocol's results as a whole. */
export async function parseProtocols() {
  return track("parliament:results", async () => {
    const todo = await db().select().from(protocols).where(lt(protocols.parserVersion, PARSER_VERSION)).limit(10)
    let n = 0
    const weak: string[] = []
    for (const p of todo) {
      const rows = await readProtocol(new Uint8Array(p.pdf))
      await db().transaction(async (tx) => {
        await tx.delete(results).where(eq(results.protocolId, p.id))
        if (rows.length)
          await tx.insert(results).values(
            rows.map((r, i) => ({ ...r, id: `${p.id}#${i}`, protocolId: p.id, seq: i }))
          )
        // A new result (e.g. adopted after the committee) needs a new draft.
        const ids = [...new Set(rows.map((r) => r.drucksache).filter((x): x is string => !!x))]
        if (ids.length) await tx.update(papers).set({ draftVersion: 0 }).where(inArray(papers.id, ids))
        await tx
          .update(protocols)
          .set({ parsedAt: new Date(), parserVersion: PARSER_VERSION, items: rows.length, understood: rows.filter((r) => r.understood).length })
          .where(eq(protocols.id, p.id))
      })
      n += rows.length
      const understood = rows.filter((r) => r.understood).length
      if (!rows.length || understood / rows.length < 0.9) weak.push(`Sitzung ${p.session}: ${understood}/${rows.length}`)
    }
    // Saved anyway; the error in ops.source_runs is the signal to look at the protocol (layout change?).
    if (weak.length) throw new Error(`under 90 % understood: ${weak.join(", ")}`)
    return n
  })
}

// The daily cron shares 300 s with every other source: at most 40 papers and 60 s, the rest follows next night.
const FETCH_PER_RUN = 40
/** A failed paper is tried again after two hours, at most five times (ParlDok turns some requests away in bursts). */
const RETRY_AFTER = 2 * 3600 * 1000
const MAX_ATTEMPTS = 5

/** "%PDF" body, or an HTML page that links the PDF. */
async function loadPaperPdf(url: string): Promise<Uint8Array | "missing"> {
  const res = await fetchWithRetry(url, {}, 2, 20_000)
  if (res.status === 404) return "missing"
  if (!res.ok) throw new Error(`${res.status} for ${url}`)
  const buf = new Uint8Array(await res.arrayBuffer())
  if (Buffer.from(buf.subarray(0, 4)).toString() === "%PDF") return buf
  const html = Buffer.from(buf).toString("utf8")
  const href = html.match(/href=["']([^"']+\.pdf(?:\?[^"']*)?)["']/i)?.[1]
  if (!href) return "missing"
  const pdf = await fetchWithRetry(new URL(href.replace(/&amp;/g, "&"), url).href, {}, 2, 20_000)
  if (!pdf.ok) throw new Error(`${pdf.status} for ${href}`)
  const body = new Uint8Array(await pdf.arrayBuffer())
  return Buffer.from(body.subarray(0, 4)).toString() === "%PDF" ? body : "missing"
}

/**
 * Papers read before the parser cut the attachments off the Petitum (a whole annual report in one case):
 * cut them from the stored text, no new download, and let their summary be drafted again from the clean
 * Petitum (reviewed summaries stay). The SQL test is the parser's own pattern, so after one run nothing matches.
 */
export async function repairPetitums(): Promise<number> {
  const rows = await db()
    .select({ id: papers.id, petitum: papers.petitum })
    .from(papers)
    .where(sql`regexp_like(${papers.petitum}, ${ANNEX.source}, 'n')`)
  for (const r of rows) {
    const petitum = withoutAnnex(r.petitum!).trim() || null
    await db()
      .update(papers)
      .set({ petitum, points: petitum ? pointsOf(petitum) : [], draftVersion: sql`case when ${papers.reviewed} then ${papers.draftVersion} else 0 end` })
      .where(eq(papers.id, r.id))
  }
  return rows.length
}

/** Fetches the papers behind shown results from ParlDok. Failures are retried after two hours, five times. */
export async function fetchPapers(opts: { limit?: number; budgetMs?: number; pauseMs?: number } = {}) {
  const limit = opts.limit ?? FETCH_PER_RUN
  const budget = opts.budgetMs ?? 60_000
  const started = Date.now()
  return track("parliament:papers", async () => {
    await repairPetitums()
    const wanted = await db()
      .selectDistinct({ id: results.drucksache })
      .from(results)
      .leftJoin(papers, eq(papers.id, results.drucksache))
      .where(and(shownResult, or(
            isNull(papers.id),
            and(eq(papers.status, "error"), lt(papers.attempts, MAX_ATTEMPTS), lt(papers.triedAt, new Date(Date.now() - RETRY_AFTER))),
            // Read before the parser knew Senatsanträge: read once more.
            and(eq(papers.status, "ok"), isNull(papers.petitum), lt(papers.attempts, MAX_ATTEMPTS))
          )))
      .limit(limit)
    let ok = 0
    const errors: string[] = []
    for (const { id } of wanted) {
      if (!id) continue
      if (Date.now() - started > budget) break
      // A short pause between papers: polite to ParlDok, and no burst that looks like an attack.
      if (opts.pauseMs) await new Promise((r) => setTimeout(r, opts.pauseMs))
      try {
        const pdf = await loadPaperPdf(parldokUrl(id))
        if (pdf === "missing") {
          await upsertPaper(id, { status: "missing" })
          continue
        }
        const t = readPaperText(await pdfText(pdf))
        await upsertPaper(id, {
          status: "ok",
          error: null,
          kind: t.kind,
          date: t.date,
          factions: t.factions,
          petitum: t.petitum,
          points: t.points,
          reasons: t.reasons.slice(0, 8000),
        })
        ok++
      } catch (e) {
        const why = (e instanceof Error ? e.message : String(e)).slice(0, 300)
        errors.push(`${id}: ${why}`)
        await upsertPaper(id, { status: "error", error: why })
      }
    }
    // Every paper failing at once means ParlDok is shut to us (blocked or moved): worth an alert.
    if (wanted.length && !ok && errors.length === wanted.length) throw new Error(`ParlDok: ${errors.slice(0, 3).join("; ")}`)
    return ok
  })
}

async function upsertPaper(id: string, set: Partial<typeof papers.$inferInsert> & { status: string }) {
  const now = new Date()
  await db()
    .insert(papers)
    .values({ id, ...set, attempts: 1, triedAt: now })
    .onConflictDoUpdate({ target: papers.id, set: { ...set, attempts: sql`${papers.attempts} + 1`, triedAt: now } })
}

const DRAFTS_PER_RUN = 40
const DRAFT_PARALLEL = 8

type PaperRow = typeof papers.$inferSelect

/** The AI draft for one fetched paper, from its latest result; "nothing" when there is no result or Petitum yet. Not stored. */
export async function draftFor(p: PaperRow): Promise<Awaited<ReturnType<typeof draftDecision>> | "nothing"> {
  const rows = await db()
    .select({ kind: results.kind, title: results.title, part: results.part, sittingOn: protocols.sittingOn, session: protocols.session })
    .from(results)
    .innerJoin(protocols, eq(protocols.id, results.protocolId))
    .where(and(eq(results.drucksache, p.id), shownResult))
    .orderBy(desc(protocols.session))
  const latest = rows.filter((r) => r.session === rows[0]?.session)
  const result = (latest.find((r) => r.kind === "angenommen") ?? latest[0])?.kind as "angenommen" | "abgelehnt" | "ueberwiesen" | undefined
  if (!result || !p.petitum) return "nothing"
  return draftDecision({
    badge: badgeOf(result, rows[0]?.title ?? "", p.petitum).de,
    title: rows[0]?.title ?? p.id,
    kind: p.kind ?? "Drucksache",
    result,
    reasons: p.reasons ?? "",
    petitum: p.petitum,
    partLabels: [...new Set(latest.map((r) => r.part).filter((x): x is string => !!x))],
    places: ALL_PLACES,
  })
}

/** Plain-language drafts for fetched papers, newest decisions first. */
export async function draftPapers(budgetMs = 80_000, limit = DRAFTS_PER_RUN) {
  return track("parliament:drafts", async () => {
    if (!hasDrafts()) return 0
    const todo = await db()
      .select()
      .from(papers)
      .where(and(eq(papers.status, "ok"), lt(papers.draftVersion, DECISION_DRAFT_VERSION), eq(papers.reviewed, false)))
      .orderBy(desc(papers.date))
      .limit(limit)
    let n = 0
    const one = async (p: (typeof todo)[number]) => {
      const d = await draftFor(p)
      // Nothing to explain yet; a later result resets draftVersion (parseProtocols).
      if (d === "nothing") return void (await db().update(papers).set({ draftVersion: DECISION_DRAFT_VERSION }).where(eq(papers.id, p.id)))
      if (!d) return
      await db()
        .update(papers)
        .set({ short: d.short, about: d.about, forYou: d.forYou, next: d.next, parts: d.parts, places: d.places, draftVersion: DECISION_DRAFT_VERSION })
        .where(eq(papers.id, p.id))
      n++
    }
    // At most 80 s by default, so the matter texts that run after this in the same cron get their turn.
    const started = Date.now()
    for (let i = 0; i < todo.length && Date.now() - started < budgetMs; i += DRAFT_PARALLEL) await Promise.all(todo.slice(i, i + DRAFT_PARALLEL).map(one))
    return n
  })
}

/**
 * One-off catch-up of the backlog (all papers not loaded yet, then their texts), started from
 * /api/catchup/buergerschaft. At most once per 10 minutes and only while something is missing,
 * so nobody can use it to hammer ParlDok or run up AI costs.
 */
export async function catchUp(): Promise<{ status: "busy" | "done"; loaded?: number; drafted?: number; missing?: number }> {
  if (await triedWithin("parliament:catchup", 10 * 60_000)) return { status: "busy" }
  await markTried("parliament:catchup")
  const missing = async () =>
    (
      await db()
        .selectDistinct({ id: results.drucksache })
        .from(results)
        .leftJoin(papers, eq(papers.id, results.drucksache))
        .where(and(shownResult, isNull(papers.id)))
    ).length
  const loaded = await fetchPapers({ limit: 300, budgetMs: 150_000, pauseMs: 1000 })
  const drafted = await draftPapers(100_000, 200)
  return { status: "done", loaded: loaded.items ?? 0, drafted: drafted.items ?? 0, missing: await missing() }
}
