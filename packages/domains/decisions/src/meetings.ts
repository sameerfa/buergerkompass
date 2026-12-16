// Upcoming meetings from bv-hh.de: the calendar lists them per month, each meeting page has time, place and the
// public agenda with Drucksache numbers. A matter on an upcoming agenda gets "Steht auf der Tagesordnung am …";
// otherwise the next meeting of the committee that last dealt with it (contacts.ts).

import { and, eq, gte, inArray, isNull, lt, or, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchText } from "@workspace/db/http"
import { track } from "@workspace/db/ops"
import { BEZIRKE, bezirkSlug, foldGerman } from "@workspace/shared-kernel"

import { meetings } from "./schema"

const BASE = "https://bv-hh.de"

export type CalendarEntry = { url: string; date: string; title: string; place: string | null }

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
}
const text = (html: string) => decode(html.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim()

/** Meetings in one month's calendar page. The date is in the meeting's URL ("/meetings/07-12-2026-sitzung-…-7385"). */
export function parseCalendar(html: string): CalendarEntry[] {
  const out: CalendarEntry[] = []
  const seen = new Set<string>()
  // <p><a href="/hamburg-nord/meetings/07-12-2026-sitzung-…-7385">Sitzung des …</a> <span …></span><br>Ort</p>
  for (const m of html.matchAll(/<a[^>]+href="(\/[a-z-]+\/meetings\/(\d{2})-(\d{2})-(\d{4})-[^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)<\/p>/g)) {
    const url = `${BASE}${m[1]}`
    if (seen.has(url)) continue
    seen.add(url)
    const title = text(m[5]!)
    if (!title) continue
    const place = text(m[6] ?? "") || null
    out.push({ url, date: `${m[4]}-${m[3]}-${m[2]}`, title, place })
  }
  return out
}

/** A meeting page: time ("· 18:00 Uhr"), place and the Drucksachen on the agenda. */
export function parseMeeting(html: string): { time: string | null; place: string | null; agenda: string[] } {
  const t = text(html)
  const time = t.match(/·\s*(\d{1,2}:\d{2})\s*Uhr/)?.[1] ?? null
  const place = t.match(/\d{1,2}:\d{2}\s*Uhr\s+(.+?)\s+TOP\b/)?.[1]?.trim() ?? null
  // Only the agenda table (after its "TOP … Titel … Drucksache" header) holds Drucksache numbers.
  const top = t.search(/\bTOP\b.{0,40}\bDrucksache\b/)
  const body = top >= 0 ? t.slice(top) : ""
  const agenda = [...new Set([...body.matchAll(/(?<![\d.-])(\d{2}-\d{3,5}(?:\.\d+)*)(?![\d-])/g)].map((m) => m[1]!))]
  return { time: time ? time.padStart(5, "0") : null, place, agenda }
}

/** "Sitzung des Regionalausschusses Barmbek-Uhlenhorst-…" and "Regionalausschuss Barmbek-Uhlenhorst-…" → the same key. */
export function bodyKey(s: string): string {
  return foldGerman(s)
    .replace(/^(entfaellt!?-?\s*)?sitzung\s+(des|der)\s+/, "")
    .replace(/\(nichtoeffentlich\)/, "")
    .replace(/ausschusses/g, "ausschuss")
    .replace(/[^\p{L}\d]/gu, "")
}

const iso = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })

/**
 * Calendar of this and next month for each Bezirk, then the pages of meetings in the next 21 days that
 * weren't read today (agendas appear about a week ahead). Stops at the time budget; the rest follows next run.
 */
export async function ingestMeetings(opts: { bezirke?: readonly string[]; budgetMs?: number } = {}) {
  const bezirke = opts.bezirke ?? BEZIRKE
  const until = Date.now() + (opts.budgetMs ?? 45_000)
  return track(`decisions:meetings${opts.bezirke?.length === 1 ? `:${bezirkSlug(opts.bezirke[0]!)}` : ""}`, async () => {
    const now = new Date()
    const today = iso(now)
    let seen = 0
    let read = 0
    for (const bezirk of bezirke) {
      const slug = bezirkSlug(bezirk)
      for (const offset of [0, 1]) {
        if (Date.now() > until) break
        const d = new Date(now.getFullYear(), now.getMonth() + offset, 1)
        const entries = parseCalendar(await fetchText(`${BASE}/${slug}/calendar?month=${d.getMonth() + 1}&year=${d.getFullYear()}`))
        for (const e of entries.filter((e) => e.date >= today)) {
          await db()
            .insert(meetings)
            .values({ id: e.url, bezirk, date: e.date, title: e.title, place: e.place })
            .onConflictDoUpdate({ target: meetings.id, set: { date: e.date, title: e.title, place: sql`coalesce(${meetings.place}, ${e.place})` } })
          seen++
        }
      }
    }
    const soon = iso(new Date(now.getTime() + 21 * 24 * 3600 * 1000))
    const due = await db()
      .select({ id: meetings.id })
      .from(meetings)
      .where(and(inArray(meetings.bezirk, [...bezirke]), gte(meetings.date, today), lt(meetings.date, soon), or(isNull(meetings.readAt), lt(meetings.readAt, new Date(now.getTime() - 20 * 3600 * 1000)))))
      .orderBy(meetings.date)
    for (const m of due) {
      if (Date.now() > until) break
      try {
        const p = parseMeeting(await fetchText(m.id))
        await db().update(meetings).set({ time: p.time, place: p.place ?? undefined, agenda: p.agenda, readAt: new Date() }).where(eq(meetings.id, m.id))
        read++
      } catch (e) {
        await db().update(meetings).set({ readAt: new Date() }).where(eq(meetings.id, m.id))
        console.error(`[meetings] ${m.id}: ${e instanceof Error ? e.message : e}`)
      }
      await new Promise((r) => setTimeout(r, 300))
    }
    // Past meetings aren't needed for "next meeting".
    await db().delete(meetings).where(lt(meetings.date, iso(new Date(now.getTime() - 7 * 24 * 3600 * 1000))))
    return seen + read
  })
}

export type Meeting = typeof meetings.$inferSelect

/** Upcoming meetings for some Bezirke (today and later), soonest first. */
export async function upcomingMeetings(bezirke: string[]): Promise<Meeting[]> {
  if (!bezirke.length) return []
  return db()
    .select()
    .from(meetings)
    .where(and(inArray(meetings.bezirk, bezirke), gte(meetings.date, iso(new Date()))))
    .orderBy(meetings.date, meetings.time)
}
