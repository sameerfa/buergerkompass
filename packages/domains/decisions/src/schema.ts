import { boolean, index, jsonb, pgSchema, smallint, text, timestamp } from "drizzle-orm/pg-core"
import type { Localized } from "@workspace/shared-kernel"

export const decisions = pgSchema("decisions")

/**
 * District council papers (Drucksachen) via bv-hh.de's RSS feeds (open source, street-tagged).
 * A paper can arrive through several feeds (Stadtteil, street, Bezirk); we remember which.
 */
export const papers = decisions.table(
  "papers",
  {
    id: text("id").primaryKey(), // bv-hh document URL
    number: text("number"),
    title: text("title").notNull(),
    kind: text("kind"),
    bezirk: text("bezirk"),
    excerpt: text("excerpt"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    stadtteile: text("stadtteile").array().default([]).notNull(),
    streets: text("streets").array().default([]).notNull(),
    textHash: text("text_hash"),
    short: jsonb("short").$type<Localized>(),
    about: jsonb("about").$type<Localized>(),
    /** What it would mean for people nearby, phrased for the paper's step; null for questions or when the text says nothing concrete. */
    forYou: jsonb("for_you").$type<Localized>(),
    /** Which draft prompt produced short/about/forYou; older versions are re-drafted (newest papers first). */
    draftVersion: smallint("draft_version").default(0).notNull(),
    reviewed: boolean("reviewed").default(false).notNull(),
    firstSeen: timestamp("first_seen", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("papers_bezirk_idx").on(t.bezirk),
    index("papers_published_idx").on(t.publishedAt),
    index("papers_stadtteile_idx").using("gin", t.stadtteile),
    index("papers_streets_idx").using("gin", t.streets),
  ]
)

/** Plain-language labels for paper types the hand-written glossary doesn't cover (AI-drafted once per type). */
export const kindLabels = decisions.table("kind_labels", {
  kind: text("kind").primaryKey(),
  label: jsonb("label").$type<Localized>().notNull(),
  explain: jsonb("explain").$type<Localized>().notNull(),
  reviewed: boolean("reviewed").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
})
