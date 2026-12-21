import { boolean, date, doublePrecision, index, jsonb, pgSchema, text, timestamp } from "drizzle-orm/pg-core"
import { geometry } from "@workspace/db"
import type { Localized } from "@workspace/shared-kernel"

export const projects = pgSchema("projects")

/**
 * Construction sites (Bauweiser, baustellen/baustelle) and development plans in progress
 * (bplaene/prosin_imverfahren) plus plans that took effect recently (bplaene/hh_hh_festgestellt;
 * ends_on = the date the plan took effect). All dl-de/by-2.0, "Freie und Hansestadt Hamburg".
 * Items that disappear from the source are kept with gone_at set: that is how "Schon da" works.
 */
export const items = projects.table(
  "items",
  {
    id: text("id").primaryKey(),
    /** "verkehr": roadworks from the police traffic reports (wfs_verkehrsinformation), id "vm:<report>". */
    source: text("source", { enum: ["baustelle", "bplan", "verkehr"] }).notNull(),
    stage: text("stage", { enum: ["planned", "underway", "done"] }).notNull(),
    title: text("title").notNull(),
    org: text("org"),
    startsOn: date("starts_on"),
    endsOn: date("ends_on"),
    link: text("link"),
    bezirk: text("bezirk"),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    geom: geometry("geom").notNull(),
    props: jsonb("props").$type<Record<string, unknown>>().notNull(),
    textHash: text("text_hash"),
    short: jsonb("short").$type<Localized>(),
    about: jsonb("about").$type<Localized>(),
    forYou: jsonb("for_you").$type<Localized>(),
    /** Bebauungspläne: "Mehr dazu" from the plan's page on hamburg.de (area, procedure, past participation, who to ask). */
    more: jsonb("more").$type<Localized>(),
    /** Bebauungspläne: when the plan's page was last read (also when it failed, so it isn't retried every night). */
    pageAt: timestamp("page_at", { withTimezone: true }),
    reviewed: boolean("reviewed").default(false).notNull(),
    firstSeen: timestamp("first_seen", { withTimezone: true }).defaultNow().notNull(),
    lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
    goneAt: timestamp("gone_at", { withTimezone: true }),
  },
  (t) => [index("items_geom_idx").using("gist", t.geom), index("items_bezirk_idx").on(t.bezirk)]
)
