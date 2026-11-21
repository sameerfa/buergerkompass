import { desc, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { formatDate, same, type DetailView, type ListItem, type Localized } from "@workspace/shared-kernel"

import { splitByTopic, type TopicShare } from "./breakdown"
import { guessOptions, isoWeek, seedOf } from "./guess"
import { grants } from "./schema"

export { grants } from "./schema"

type Row = typeof grants.$inferSelect

export function euro(n: number, lang: "de" | "en" = "de"): string {
  return new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)
}

function euroL(n: number): Localized {
  return { de: euro(n, "de"), en: euro(n, "en") }
}

/** "54,1 Mio. €" / "€54.1m" */
export function millions(n: number): Localized {
  const m = Math.round(n / 100_000) / 10
  return { de: `${m.toLocaleString("de-DE")} Mio. €`, en: `€${m.toLocaleString("en-GB")}m` }
}

const SOURCE = { url: "https://suche.transparenz.hamburg.de/dataset/zuwendungsvorgaenge-2025", fetchedAt: "", licence: "CC0, Transparenzportal Hamburg" }

export function toListItem(r: Row): ListItem {
  const recipient: Localized = r.recipientPublic && r.recipient ? same(r.recipient) : { de: "Privatperson (Name nicht angezeigt)", en: "Private person (name not shown)" }
  const period =
    r.periodFrom || r.periodTo
      ? {
          de: [r.periodFrom && formatDate(r.periodFrom).de, r.periodTo && formatDate(r.periodTo).de].filter(Boolean).join(" – "),
          en: [r.periodFrom && formatDate(r.periodFrom).en, r.periodTo && formatDate(r.periodTo).en].filter(Boolean).join(" – "),
        }
      : undefined
  const facts: DetailView["facts"] = [
    ...(r.amount != null ? [{ label: { de: "Wie viel Geld?", en: "How much money?" }, value: euroL(r.amount) }] : []),
    { label: { de: "Wer bekommt es?", en: "Who gets it?" }, value: recipient },
    ...(r.authority ? [{ label: { de: "Wer zahlt?", en: "Who pays?" }, value: same([r.authority, r.office].filter(Boolean).join(", ")) }] : []),
    ...(period ? [{ label: { de: "Für welchen Zeitraum?", en: "For which period?" }, value: period }] : []),
    ...(r.kind ? [{ label: { de: "Art", en: "Type" }, value: same(r.kind) }] : []),
  ]
  const view: DetailView = {
    ref: { domain: "funding", id: r.inez },
    kind: { de: "Zuschuss aus Steuergeld", en: "Grant from tax money" },
    title: r.purpose ?? "Zuwendung",
    status: r.year ? { label: { de: `Bescheid ${r.year}`, en: `Decided ${r.year}` }, tone: "neutral" } : undefined,
    about: {
      de: "Geld der Stadt für einen Verein oder ein Projekt, das nicht zurückgezahlt werden muss.",
      en: "City money for a club or project that doesn't have to be paid back.",
    },
    badges: ["grant"],
    facts,
    sources: [SOURCE],
  }
  return {
    id: `grant:${r.inez}`,
    view,
    short: same(r.purpose ?? "Zuwendung"),
    sub: r.amount != null ? { de: `${euro(r.amount, "de")} · ${recipient.de}`, en: `${euro(r.amount, "en")} · ${recipient.en}` } : recipient,
    scope: "near",
    date: r.decidedOn ?? undefined,
  }
}

/** Latest year with grants from your Bezirksamt: how many and how much (deduplicated per grant). */
export async function districtTotals(bezirk: string) {
  const where = sql`${grants.authority} ilike ${"%bezirksamt%"} and ${grants.authority} ilike ${"%" + bezirk + "%"}`
  const yr = await db().select({ y: sql<number | null>`max(${grants.year})` }).from(grants).where(where)
  const year = yr[0]?.y
  if (!year) return null
  const rows = await db()
    .select({ n: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum(${grants.amount}), 0)::float` })
    .from(grants)
    .where(sql`${where} and ${grants.year} = ${year}`)
  return { year, count: rows[0]?.n ?? 0, sum: rows[0]?.sum ?? 0, sumLabel: millions(rows[0]?.sum ?? 0) }
}

/** Your Bezirksamt's grants in the latest year: what for (by topic) and the 5 biggest. Always filled when totals are. */
export async function districtBreakdown(bezirk: string): Promise<{ year: number; topics: TopicShare[]; top: ListItem[] } | null> {
  const where = sql`${grants.authority} ilike ${"%bezirksamt%"} and ${grants.authority} ilike ${"%" + bezirk + "%"}`
  const yr = await db().select({ y: sql<number | null>`max(${grants.year})` }).from(grants).where(where)
  const year = yr[0]?.y
  if (!year) return null
  const inYear = sql`${where} and ${grants.year} = ${year}`
  const [rows, top] = await Promise.all([
    db().select({ purpose: grants.purpose, amount: grants.amount }).from(grants).where(inYear),
    db()
      .select()
      .from(grants)
      .where(sql`${inYear} and ${grants.amount} is not null and coalesce(${grants.purpose}, '') !~* 'datenschutzw'`)
      .orderBy(desc(grants.amount))
      .limit(5),
  ])
  return { year, topics: splitByTopic(rows), top: top.map(toListItem) }
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

/**
 * Grants that name your Stadtteil or street in recipient or purpose, last 2 years, biggest first.
 * Text matching, so it finds some but not all local grants (shown as "Beispiele").
 */
export async function localGrants(opts: { stadtteil: string | null; street: string }, limit = 8): Promise<ListItem[]> {
  const words = [opts.stadtteil, opts.street].filter((w): w is string => Boolean(w && w.length > 2))
  if (!words.length) return []
  const re = `\\m(${words.map(escapeRegex).join("|")})\\M`
  const rows = await db()
    .select()
    .from(grants)
    .where(
      sql`(${grants.purpose} ~* ${re} or (${grants.recipientPublic} and ${grants.recipient} ~* ${re}))
          and ${grants.year} >= extract(year from now())::int - 2
          and coalesce(${grants.purpose}, '') !~* 'datenschutzw'`
    )
    .orderBy(desc(grants.amount))
    .limit(limit)
  return rows.map(toListItem)
}

export { guessOptions, isoWeek, roundNice, seedOf } from "./guess"
export { splitByTopic, type TopicShare } from "./breakdown"

/** What the "Schätz mal" card needs. `amount` is the real sum; options are rounded ("ca."). */
export type WeeklyGuess = { week: string; item: ListItem; amount: number; year: number | null; options: number[]; answer: number }

/**
 * One real grant from your Bezirksamt per week (same question for everyone in the Bezirk that week).
 * Only grants with a readable purpose and a sum between 1.000 € and 1 Mio. €, last 2 years.
 */
export async function weeklyGuess(bezirk: string, todayIso: string): Promise<WeeklyGuess | null> {
  const week = isoWeek(todayIso)
  const where = sql`${grants.authority} ilike ${"%bezirksamt%"} and ${grants.authority} ilike ${"%" + bezirk + "%"}
    and ${grants.amount} between 1000 and 1000000
    and ${grants.year} >= extract(year from now())::int - 2
    and length(coalesce(${grants.purpose}, '')) between 12 and 140
    and coalesce(${grants.purpose}, '') !~* 'datenschutzw'`
  const n = await db().select({ n: sql<number>`count(*)::int` }).from(grants).where(where)
  const count = n[0]?.n ?? 0
  if (!count) return null
  const seed = seedOf(`${week}:${bezirk}`)
  const rows = await db().select().from(grants).where(where).orderBy(grants.inez).limit(1).offset(seed % count)
  const r = rows[0]
  if (!r || r.amount == null) return null
  const { options, answer } = guessOptions(r.amount, seed)
  return { week, item: toListItem(r), amount: r.amount, year: r.year, options, answer }
}
