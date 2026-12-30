import { eq, sql } from "drizzle-orm"
import { integer, jsonb, pgSchema, text, timestamp } from "drizzle-orm/pg-core"

import { db } from "./index"

export const ops = pgSchema("ops")

/** One row per source + key (e.g. "bvhh" + "Hamm"): when it was last fetched and how it went. */
export const sourceRuns = ops.table("source_runs", {
  id: text("id").primaryKey(),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastOkAt: timestamp("last_ok_at", { withTimezone: true }),
  lastError: text("last_error"),
  items: integer("items"),
  etag: text("etag"),
})

export async function lastOk(id: string): Promise<Date | null> {
  const rows = await db().select({ at: sourceRuns.lastOkAt }).from(sourceRuns).where(eq(sourceRuns.id, id))
  return rows[0]?.at ?? null
}

export async function isStale(id: string, maxAgeMs: number): Promise<boolean> {
  const at = await lastOk(id)
  return !at || Date.now() - at.getTime() > maxAgeMs
}

/** Runs an ingest step, records success or failure, never throws (one broken source must not stop the others). */
export async function track(id: string, run: () => Promise<number>): Promise<{ id: string; ok: boolean; items?: number; error?: string }> {
  const now = new Date()
  try {
    const items = await run()
    await db()
      .insert(sourceRuns)
      .values({ id, lastRunAt: now, lastOkAt: now, lastError: null, items })
      .onConflictDoUpdate({ target: sourceRuns.id, set: { lastRunAt: now, lastOkAt: now, lastError: null, items } })
    return { id, ok: true, items }
  } catch (e) {
    const error = e instanceof Error ? e.message : String(e)
    await db()
      .insert(sourceRuns)
      .values({ id, lastRunAt: now, lastError: error })
      .onConflictDoUpdate({ target: sourceRuns.id, set: { lastRunAt: now, lastError: error } })
      .catch(() => {})
    console.error(`[ingest] ${id} failed:`, error)
    return { id, ok: false, error }
  }
}

/** "Stand" date for a source, shown under each section. */
export async function standOf(prefix: string): Promise<Date | null> {
  const rows = await db()
    .select({ at: sql<Date | null>`max(${sourceRuns.lastOkAt})` })
    .from(sourceRuns)
    .where(sql`${sourceRuns.id} like ${prefix + "%"}`)
  const v = rows[0]?.at
  return v ? new Date(v) : null
}

/** True if any attempt (ok or failed) ran within the window: stops a broken source from slowing every request. */
export async function triedWithin(id: string, ms: number): Promise<boolean> {
  const rows = await db().select({ at: sourceRuns.lastRunAt }).from(sourceRuns).where(eq(sourceRuns.id, id))
  const at = rows[0]?.at
  return Boolean(at && Date.now() - at.getTime() < ms)
}

/** Claims a source for refreshing so concurrent visitors don't all start the same import. */
export async function markTried(id: string): Promise<void> {
  const now = new Date()
  await db()
    .insert(sourceRuns)
    .values({ id, lastRunAt: now })
    .onConflictDoUpdate({ target: sourceRuns.id, set: { lastRunAt: now } })
}

/** Readable text (and plain-language summary) of official source pages shown inside the app; refetched after a week. */
export const sourceCache = ops.table("source_cache", {
  url: text("url").primaryKey(),
  title: text("title"),
  text: text("text"),
  summary: jsonb("summary").$type<{ de: string; en: string }>(),
  status: text("status").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
})

export type ImprintPerson = { name: string; address: string[] }
export type ImprintDetails = {
  /** Providers (Diensteanbieter): full names and postal addresses where they can be served (no P.O. box). */
  providers: ImprintPerson[]
  /** Responsible for editorial content (§ 18 Abs. 2 MStV). With several people, each names their part (required by law). */
  editors: (ImprintPerson & { part?: { de: string; en: string } })[]
  /** A second quick way to reach the providers, optional. */
  phone: string | null
}

/** The legal notice's personal details, one row. Kept here so they are not in the repo; the site shows them publicly. */
export const imprint = ops.table("imprint", {
  id: text("id").primaryKey().default("current"),
  providers: jsonb("providers").$type<ImprintDetails["providers"]>().notNull(),
  editors: jsonb("editors").$type<ImprintDetails["editors"]>().notNull(),
  phone: text("phone"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
})

export async function imprintDetails(): Promise<ImprintDetails | undefined> {
  const rows = await db().select({ providers: imprint.providers, editors: imprint.editors, phone: imprint.phone }).from(imprint).where(eq(imprint.id, "current"))
  return rows[0]
}
