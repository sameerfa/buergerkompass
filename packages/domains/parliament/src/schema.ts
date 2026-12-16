// Bürgerschaft (Hamburg state parliament): archived "vorläufige Beschlussprotokolle" and the results read from them.
import { boolean, customType, date, index, integer, jsonb, pgSchema, smallint, text, timestamp } from "drizzle-orm/pg-core"
import type { Localized } from "@workspace/shared-kernel"

import type { Point } from "./drucksache"

export const parliament = pgSchema("parliament")

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea"
  },
})

/** One row per protocol PDF. The PDF itself is kept: the Bürgerschaft only lists the last five sessions. */
export const protocols = parliament.table("protocols", {
  /** The PDF's URL on hamburgische-buergerschaft.de. */
  id: text("id").primaryKey(),
  term: smallint("term").notNull(),
  session: integer("session").notNull(),
  sittingOn: date("sitting_on"),
  sha256: text("sha256").notNull(),
  pdf: bytea("pdf").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
  /** Set by the parser; null = not parsed yet (or parser version changed). */
  parsedAt: timestamp("parsed_at", { withTimezone: true }),
  parserVersion: smallint("parser_version").default(0).notNull(),
  items: integer("items"),
  understood: integer("understood"),
})

/** One result line: an agenda item (or one Ziffer of it) and how it was decided. */
export const results = parliament.table(
  "results",
  {
    /** `${protocolId}#${seq}` */
    id: text("id").primaryKey(),
    protocolId: text("protocol_id").notNull(),
    seq: integer("seq").notNull(),
    top: text("top"),
    /** "23/6017" */
    drucksache: text("drucksache"),
    title: text("title"),
    /** As the protocol says it: "Antrag der CDU-Fraktion", "Senatsantrag". */
    submitter: text("submitter"),
    /** Set when this result is about a paper covered by a committee report: the report's Drucksache. */
    report: text("report"),
    /** Papers this Senate report answers ("Stellungnahme zum Ersuchen … Drs. 23/2226"). */
    answers: text("answers").array().default([]).notNull(),
    /** Which part was voted on, as written: "Ziffern 1 bis 3", "Empf. zu Eing. 1463/26". */
    part: text("part"),
    /** Bracketed notes as written: "(in 1. und 2. Lesung)", "(auf Antrag der SPD, GRÜNEN und CDU)". */
    note: text("note"),
    section: text("section"),
    /** The result sentence exactly as in the PDF. Always shown when understood = false. */
    raw: text("raw").notNull(),
    kind: text("kind"),
    unanimous: boolean("unanimous").default(false).notNull(),
    /** For / against the paper itself (a rejection's lists are swapped when read). Factions ("spd", …) or named members ("abg:Risch"). */
    yes: text("yes").array().default([]).notNull(),
    no: text("no").array().default([]).notNull(),
    abstain: text("abstain").array().default([]).notNull(),
    committee: text("committee"),
    rollCall: boolean("roll_call").default(false).notNull(),
    amended: boolean("amended").default(false).notNull(),
    understood: boolean("understood").notNull(),
    page: smallint("page").notNull(),
  },
  (t) => [
    index("results_drucksache_idx").on(t.drucksache),
    index("results_protocol_idx").on(t.protocolId),
    index("results_answers_idx").using("gin", t.answers),
  ]
)

/** One row per voted-on paper: its Petitum from ParlDok and the plain-language drafts made from it. */
export const papers = parliament.table("papers", {
  /** "23/5967" */
  id: text("id").primaryKey(),
  /** "ok", "error" (try again later), "missing" (ParlDok has no PDF). */
  status: text("status").notNull(),
  attempts: smallint("attempts").default(0).notNull(),
  /** Why the last fetch failed (HTTP status, timeout), shown in the test set. */
  error: text("error"),
  triedAt: timestamp("tried_at", { withTimezone: true }).defaultNow().notNull(),
  kind: text("kind"),
  date: date("date"),
  factions: text("factions").array().default([]).notNull(),
  petitum: text("petitum"),
  points: jsonb("points").$type<Point[]>().default([]).notNull(),
  /** Text before the Petitum, shortened; input for the summary only. */
  reasons: text("reasons"),
  short: jsonb("short").$type<Localized>(),
  about: jsonb("about").$type<Localized>(),
  forYou: jsonb("for_you").$type<Localized>(),
  /** "Wie geht es weiter?" */
  next: jsonb("next").$type<Localized>(),
  /** Plain words for each part voted on separately, keyed by the protocol's label ("Ziffer 1c"). */
  parts: jsonb("parts").$type<{ label: string; text: Localized }[]>().default([]).notNull(),
  /** Stadtteile/Bezirke the paper concretely concerns (from a fixed list). */
  places: text("places").array().default([]).notNull(),
  draftVersion: smallint("draft_version").default(0).notNull(),
  reviewed: boolean("reviewed").default(false).notNull(),
})

/** Test-set runs of the Bürgerschaft prompt, one per prompt version (see draft-eval.ts). */
export const draftEvals = parliament.table("draft_evals", {
  version: smallint("version").primaryKey(),
  status: text("status").notNull(), // running | done
  results: jsonb("results").$type<unknown>(),
  startedAt: timestamp("started_at", { withTimezone: true }).defaultNow().notNull(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
})
