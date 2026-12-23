import { boolean, index, jsonb, pgSchema, smallint, text, timestamp } from "drizzle-orm/pg-core"
import type { Localized } from "@workspace/shared-kernel"

import type { Outcome } from "./outcomes"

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
    /** Full text from the paper's page on bv-hh.de (Sachverhalt + Petitum); the feed only has the first lines. */
    body: text("body"),
    /** The paper's own plain-language summary, word for word, when it has one. */
    plain: text("plain"),
    /** What committees recorded about it ("28.09.2026 · Regionalausschuss …: … zur Kenntnis genommen."). */
    sessions: text("sessions").array().default([]).notNull(),
    /** Results per meeting from the page's "Beratungsreihenfolge" (see outcomes.ts); null = not read for results yet. */
    outcomes: jsonb("outcomes").$type<Outcome[]>(),
    /** When a vote was first seen or changed: texts drafted before it are out of date. */
    outcomeAt: timestamp("outcome_at", { withTimezone: true }),
    /** Last attempt to read the page (also set when it failed, so a broken page isn't retried every night). */
    bodyAt: timestamp("body_at", { withTimezone: true }),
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

/**
 * One AI draft per matter (Vorgang): all papers of a motion, its committee recommendation and the
 * replies, written by the editorial guide. Keyed by the matter's lead paper; `members` tells
 * whether the matter has grown since (a new reply means a new draft).
 */
export const matters = decisions.table(
  "matters",
  {
    id: text("id").primaryKey(), // lead paper id (bv-hh document URL)
    members: text("members").array().notNull(),
    title: jsonb("title").$type<Localized>(),
    badge: jsonb("badge").$type<Localized>(),
    about: jsonb("about").$type<Localized>(),
    forYou: jsonb("for_you").$type<Localized>(),
    next: jsonb("next").$type<Localized>(),
    /** "Mehr dazu" in the sheet: details from the papers (who, what exactly, why, when decided). */
    more: jsonb("more").$type<Localized>(),
    /** Fields left out because they failed the guide's checks twice, with the reasons. */
    dropped: jsonb("dropped").$type<Record<string, string[]>>(),
    draftVersion: smallint("draft_version").default(0).notNull(),
    reviewed: boolean("reviewed").default(false).notNull(),
    draftedAt: timestamp("drafted_at", { withTimezone: true }).defaultNow().notNull(),
  }
)

/** Test-set runs of the matter prompt, one per prompt version (see draft-eval.ts). */
export const draftEvals = decisions.table("draft_evals", {
  version: smallint("version").primaryKey(),
  status: text("status").notNull(), // running | done
  results: jsonb("results").$type<unknown>(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
})

/**
 * Upcoming meetings of the Bezirksversammlungen and their committees, from bv-hh.de's calendar and meeting
 * pages: date, time, place and the Drucksachen on the agenda. Used for "Wen kann ich dazu fragen?".
 */
export const meetings = decisions.table(
  "meetings",
  {
    id: text("id").primaryKey(), // bv-hh meeting URL
    bezirk: text("bezirk").notNull(),
    date: text("date").notNull(), // ISO day
    time: text("time"), // "18:00"
    title: text("title").notNull(), // "Sitzung des Regionalausschusses …"
    place: text("place"),
    /** Drucksachen on the public agenda ("22-2661"). */
    agenda: text("agenda").array().default([]).notNull(),
    /** Last read of the meeting page; null while only seen in the calendar. */
    readAt: timestamp("read_at", { withTimezone: true }),
  },
  (t) => [index("meetings_bezirk_date_idx").on(t.bezirk, t.date), index("meetings_agenda_idx").using("gin", t.agenda)]
)
