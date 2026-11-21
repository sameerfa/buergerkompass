import { desc, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { BEZIRKE, formatDate, same, type DetailView, type ListItem, type Localized, type Scope } from "@workspace/shared-kernel"

import { ensureFresh, type FeedKey } from "./ingest"
import { glossaryKind, type KindLabel } from "./kinds"
import { kindLabels, papers } from "./schema"

export { papers } from "./schema"

export type KindMap = Map<string, KindLabel>

/** Friendly label for a paper type: hand-written glossary, then the AI-drafted table, then the raw type. */
export function kindOf(kind: string | null, aiKinds: KindMap): KindLabel | null {
  if (!kind) return null
  return glossaryKind(kind) ?? aiKinds.get(kind) ?? null
}

type Row = typeof papers.$inferSelect

export function toListItem(
  r: Row,
  why: "street" | "stadtteil" | "bezirk",
  ctx: { street: string; stadtteil: string | null },
  aiKinds: KindMap = new Map()
): ListItem {
  const k = kindOf(r.kind, aiKinds)
  const kind: Localized = k?.label ?? same(r.kind ?? "Drucksache")
  const date = r.publishedAt?.toISOString().slice(0, 10)
  const whyLabel: Localized =
    why === "street"
      ? { de: `Erwähnt deine Straße (${ctx.street})`, en: `Mentions your street (${ctx.street})` }
      : why === "stadtteil"
        ? { de: `Betrifft deinen Stadtteil (${ctx.stadtteil})`, en: `About your neighbourhood (${ctx.stadtteil})` }
        : { de: "Aus deinem Bezirk", en: "From your district" }
  const facts: DetailView["facts"] = [
    { label: { de: "Art", en: "Type" }, value: kind },
    ...(k ? [{ label: { de: "Was ist das?", en: "What is this?" }, value: k.explain }] : []),
    ...(r.kind && k && k.label.de !== r.kind ? [{ label: { de: "Offizielle Bezeichnung", en: "Official type" }, value: same(r.kind) }] : []),
    ...(r.number ? [{ label: { de: "Nummer im Bezirk", en: "District number" }, value: same(r.number) }] : []),
    ...(date ? [{ label: { de: "Wann?", en: "When?" }, value: formatDate(date) }] : []),
    { label: { de: "Warum du das siehst", en: "Why you see this" }, value: whyLabel },
    ...(r.short ? [{ label: { de: "Offizieller Titel", en: "Official title" }, value: same(r.title) }] : []),
  ]
  const view: DetailView = {
    ref: { domain: "decisions", id: r.id },
    kind: { de: `Bezirksversammlung${r.bezirk ? ` ${r.bezirk}` : ""}`, en: `District council${r.bezirk ? ` ${r.bezirk}` : ""}` },
    title: r.short?.de ?? r.title,
    status: { label: kind, tone: r.kind === "Antrag" ? "open" : "neutral" },
    about: r.about ?? (r.excerpt ? same(r.excerpt) : undefined),
    aiDraft: (Boolean(r.about) && !r.reviewed) || undefined,
    facts,
    officialLink: { url: r.id, owner: "portal", pdf: false },
    sources: [{ url: "https://bv-hh.de", fetchedAt: "", licence: "bv-hh.de (open source), Originaldokumente: Bezirksversammlung" }],
  }
  return {
    id: r.id,
    view,
    short: r.short ?? same(r.title),
    sub: {
      de: [date ? formatDate(date).de : null, why === "street" ? "deine Straße" : null].filter(Boolean).join(" · "),
      en: [date ? formatDate(date).en : null, why === "street" ? "your street" : null].filter(Boolean).join(" · "),
    },
    scope: why === "bezirk" ? "bezirk" : "near",
    date,
  }
}

/**
 * Papers for the Projekte screen. "In der Nähe" = your Stadtteil + your street;
 * "Mein Bezirk" adds the whole district feed. Feeds older than an hour are refreshed first.
 */
export async function papersFor(opts: { scope: Scope; bezirk: string; stadtteil: string | null; street: string }): Promise<ListItem[]> {
  // Scopes build on each other: Bezirk = nearby + whole Bezirk, Hamburg = all of that + every Bezirk.
  const keys: FeedKey[] = [{ kind: "street", value: opts.street }]
  if (opts.stadtteil) keys.push({ kind: "quarter", value: opts.stadtteil })
  if (opts.scope === "bezirk") keys.push({ kind: "bezirk", value: opts.bezirk })
  if (opts.scope === "city") for (const b of BEZIRKE) keys.push({ kind: "bezirk", value: b })
  await ensureFresh(keys).catch(() => {})

  const nearCond = sql`(${opts.street} = any(${papers.streets}) or ${opts.stadtteil ?? ""} = any(${papers.stadtteile}))`
  const where = opts.scope === "near" ? nearCond : opts.scope === "bezirk" ? sql`(${nearCond} or ${papers.bezirk} = ${opts.bezirk})` : sql`true`
  const rows = await db().select().from(papers).where(where).orderBy(desc(papers.publishedAt)).limit(600)
  const aiKinds: KindMap = new Map(
    (await db().select().from(kindLabels)).map((k) => [k.kind, { label: k.label, explain: k.explain }])
  )
  const ctx = { street: opts.street, stadtteil: opts.stadtteil }
  return rows.map((r) => {
    const why = r.streets.includes(opts.street) ? "street" : opts.stadtteil && r.stadtteile.includes(opts.stadtteil) ? "stadtteil" : "bezirk"
    return toListItem(r, why, ctx, aiKinds)
  })
}
