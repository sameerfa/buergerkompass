import { and, desc, eq, inArray, isNull, like, lt, sql } from "drizzle-orm"
import { XMLParser } from "fast-xml-parser"
import { db } from "@workspace/db"
import { fetchWithRetry } from "@workspace/db/http"
import { markTried, sourceRuns, track } from "@workspace/db/ops"
import { draftKind, draftPaper, hasDrafts, PAPER_DRAFT_VERSION, textHash } from "@workspace/drafts"
import { bezirkSlug, plausibleDate } from "@workspace/shared-kernel"

import { glossaryKind, STEP_OF, trackOf } from "./kinds"
import { reuseStoredIds, toRow, type IncomingPaper } from "./oparl"
import { kindLabels, papers } from "./schema"

const BVHH = "https://bv-hh.de"
export const FRESH_MS = 60 * 60 * 1000 // bv-hh caches its feed for 15 min; one hour is plenty for us

export type FeedKey = { kind: "quarter" | "street" | "bezirk"; value: string }

export function feedId(k: FeedKey) {
  return `bvhh:${k.kind}:${k.value}`
}

export function feedUrl(k: FeedKey): string {
  if (k.kind === "quarter") return `${BVHH}/feed.rss?quarters[]=${encodeURIComponent(k.value)}`
  if (k.kind === "street") return `${BVHH}/feed.rss?streets[]=${encodeURIComponent(k.value)}`
  return `${BVHH}/feed.rss?district=${encodeURIComponent(bezirkSlug(k.value))}`
}

type RssItem = { title?: string; link?: string; guid?: string | { "#text": string }; pubDate?: string; description?: string; category?: string }

/** "23-1344 — Sitzbänke für …" → number + title. Description is "Bezirk · excerpt". */
export function parseItem(it: RssItem) {
  const raw = (it.title ?? "").trim()
  const m = raw.match(/^(\S+)\s+[—–-]\s+(.*)$/)
  const desc = (it.description ?? "").trim()
  const dm = desc.match(/^([^·]+?)\s+·\s+([\s\S]*)$/)
  const link = typeof it.link === "string" ? it.link : typeof it.guid === "string" ? it.guid : it.guid?.["#text"]
  return {
    id: link ?? raw,
    number: m?.[1] ?? null,
    title: (m?.[2] ?? raw).trim(),
    kind: it.category ?? null,
    bezirk: dm?.[1]?.trim() ?? (desc || null),
    excerpt: dm?.[2]?.trim() ?? null,
    publishedAt: plausibleDate(it.pubDate),
  }
}

export function parseFeed(xml: string) {
  const doc = new XMLParser({ ignoreAttributes: true }).parse(xml) as { rss?: { channel?: { item?: RssItem | RssItem[] } } }
  const items = doc.rss?.channel?.item
  return (Array.isArray(items) ? items : items ? [items] : []).map(parseItem)
    // No (plausible) date means an old paper bv-hh lists without one: not "what's happening now".
    .filter((p) => p.id && p.title && p.publishedAt)
}

/** A parsed bv-hh item in OParl shape. bv-hh links to its own page, so that serves as both id and web. */
export function bvhhToOParl(p: ReturnType<typeof parseItem>): IncomingPaper {
  const t = p.publishedAt && !isNaN(p.publishedAt.getTime()) ? p.publishedAt.toISOString() : null
  return {
    paper: { id: p.id, web: p.id, name: p.title, reference: p.number, paperType: p.kind, date: t?.slice(0, 10) ?? null, created: t },
    bezirk: p.bezirk,
    excerpt: p.excerpt,
  }
}

/** Fetches one feed and merges its papers; tags them with the Stadtteil or street they came through. */
export async function refreshFeed(k: FeedKey, timeoutMs = 8000, tries = 2) {
  return track(feedId(k), async () => {
    const res = await fetchWithRetry(feedUrl(k), { headers: { accept: "application/rss+xml" } }, tries, timeoutMs)
    if (!res.ok) throw new Error(`${res.status} for ${feedUrl(k)}`)
    const list = parseFeed(await res.text()).map(bvhhToOParl)
    await savePapers(list, { stadtteile: k.kind === "quarter" ? [k.value] : [], streets: k.kind === "street" ? [k.value] : [] })
    return list.length
  })
}

/**
 * Writes papers from any source and merges their Stadtteil/street tags. With matchOtherSources, papers already
 * stored from another source (same Bezirk, number and title) are updated in place instead of added twice;
 * turn it on for the OParl reader when Hamburg's new council system replaces bv-hh.
 */
export async function savePapers(list: IncomingPaper[], tags: { stadtteile: string[]; streets: string[] }, opts: { matchOtherSources?: boolean } = {}) {
  let rows = list.map(toRow)
  if (opts.matchOtherSources) {
    const numbers = [...new Set(rows.map((r) => r.number).filter((n): n is string => Boolean(n)))]
    if (numbers.length) {
      const stored = await db().select({ id: papers.id, bezirk: papers.bezirk, number: papers.number, title: papers.title }).from(papers).where(inArray(papers.number, numbers))
      rows = reuseStoredIds(rows, stored)
    }
  }
  for (const r of rows) {
    await db()
      .insert(papers)
      .values({ ...r, ...tags })
      .onConflictDoUpdate({
        target: papers.id,
        set: {
          title: sql`excluded.title`,
          kind: sql`excluded.kind`,
          excerpt: sql`excluded.excerpt`,
          stadtteile: sql`(select array(select distinct unnest(${papers.stadtteile} || excluded.stadtteile)))`,
          streets: sql`(select array(select distinct unnest(${papers.streets} || excluded.streets)))`,
        },
      })
  }
}

const RETRY_MS = 5 * 60 * 1000

type FeedRun = { id: string; lastOkAt: Date | null; lastRunAt: Date | null }

/**
 * Which feeds need a refresh: `missing` never loaded (a screen without them would be empty),
 * `old` loaded but older than an hour. A feed tried in the last 5 minutes is left alone either way.
 */
export function feedsDue(keys: FeedKey[], runs: FeedRun[], now: number): { missing: FeedKey[]; old: FeedKey[] } {
  const byId = new Map(runs.map((r) => [r.id, r]))
  const missing: FeedKey[] = []
  const old: FeedKey[] = []
  for (const k of keys) {
    const r = byId.get(feedId(k))
    if (r?.lastRunAt && now - r.lastRunAt.getTime() < RETRY_MS) continue
    if (!r?.lastOkAt) missing.push(k)
    else if (now - r.lastOkAt.getTime() > FRESH_MS) old.push(k)
  }
  return { missing, old }
}

/**
 * Refresh on demand. Feeds that never loaded are fetched now (max 4 s), because the screen needs them.
 * Feeds that are only old are handed to `later` (the app passes Next's after()), so the visitor gets the
 * stored papers right away instead of waiting for bv-hh. Without `later` it waits for both, as before.
 */
/** Returns how many feeds were fetched on the request (never-loaded ones), so shared copies can be dropped. */
export async function ensureFresh(keys: FeedKey[], later?: (run: () => Promise<unknown>) => void, known?: (k: FeedKey) => Promise<boolean>): Promise<number> {
  const runs = await db()
    .select({ id: sourceRuns.id, lastOkAt: sourceRuns.lastOkAt, lastRunAt: sourceRuns.lastRunAt })
    .from(sourceRuns)
    .where(inArray(sourceRuns.id, keys.map(feedId)))
  const due = feedsDue(keys, runs, Date.now())
  const old = due.old
  // Names come from the visitor's URL. A made-up one would be fetched now and again every night for a month.
  const real = known ? await Promise.all(due.missing.map((k) => known(k).catch(() => false))) : null
  const missing = real ? due.missing.filter((_, i) => real[i]) : due.missing
  if (later && old.length) {
    // Claimed first, so visitors arriving meanwhile don't start the same fetch.
    later(async () => {
      try {
        await Promise.all(old.map((k) => markTried(feedId(k))))
        await Promise.all(old.map((k) => refreshFeed(k)))
      } catch (e) {
        console.error("[feeds] background refresh:", e instanceof Error ? e.message : e)
      }
    })
  }
  const now = later ? missing : [...missing, ...old]
  await Promise.all(now.map((k) => refreshFeed(k, 4000, 1)))
  return now.length
}

/** Daily tick: every feed someone looked at in the last 30 days. */
export async function refreshVisitedFeeds() {
  const rows = await db()
    .select({ id: sourceRuns.id })
    .from(sourceRuns)
    .where(and(like(sourceRuns.id, "bvhh:%"), sql`${sourceRuns.lastRunAt} > now() - interval '30 days'`))
  const out = []
  for (const r of rows) {
    const [, kind, ...rest] = r.id.split(":")
    out.push(await refreshFeed({ kind: kind as FeedKey["kind"], value: rest.join(":") }))
  }
  return out
}

/** The backlog of older papers without a draft shows raw excerpts; this clears it within a few days. */
const MAX_DRAFTS_PER_RUN = 150
const DRAFT_PARALLEL = 10

export async function draftNewPapers() {
  if (!hasDrafts()) return { id: "decisions:drafts", ok: true, skipped: true }
  return track("decisions:drafts", async () => {
    const rows = await db()
      .select()
      .from(papers)
      .where(and(lt(papers.draftVersion, PAPER_DRAFT_VERSION), eq(papers.reviewed, false)))
      // Papers without any draft first, then older drafts (newest first in both).
      .orderBy(sql`${papers.short} is not null`, desc(papers.publishedAt))
      .limit(MAX_DRAFTS_PER_RUN)
    let n = 0
    // 10 at a time: 150 short drafts finish well inside the cron's 300 s.
    for (let i = 0; i < rows.length; i += DRAFT_PARALLEL) {
      const done = await Promise.all(
        rows.slice(i, i + DRAFT_PARALLEL).map(async (r) => {
          const t = trackOf(r.kind)
          const d = await draftPaper({ kind: r.kind ?? "Drucksache", title: r.title, excerpt: r.excerpt ?? "", step: t ? STEP_OF[t] : undefined })
          if (!d) return 0
          await db()
            .update(papers)
            .set({ short: d.short, about: d.about, forYou: d.forYou, draftVersion: PAPER_DRAFT_VERSION, textHash: textHash(r.title, r.excerpt) })
            .where(eq(papers.id, r.id))
          return 1
        })
      )
      n += done.reduce<number>((a, b) => a + b, 0)
    }
    return n
  })
}

/** AI labels for paper types the glossary doesn't know yet (a handful, once each). */
export async function draftNewKinds() {
  if (!hasDrafts()) return { id: "decisions:kinds", ok: true, skipped: true }
  return track("decisions:kinds", async () => {
    const kinds = await db().selectDistinct({ kind: papers.kind }).from(papers)
    const known = new Set((await db().select({ kind: kindLabels.kind }).from(kindLabels)).map((r) => r.kind))
    let n = 0
    for (const { kind } of kinds) {
      if (!kind || known.has(kind) || glossaryKind(kind)) continue
      const d = await draftKind(kind)
      if (!d) continue
      await db().insert(kindLabels).values({ kind, label: d.label, explain: d.explain }).onConflictDoNothing()
      n++
    }
    return n
  })
}
