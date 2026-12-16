import { doublePrecision, index, integer, jsonb, pgSchema, text, timestamp } from "drizzle-orm/pg-core"
import { geometry } from "@workspace/db"

export const participation = pgSchema("participation")

/**
 * DIPAS online participation (beteiligung.hamburg). Texts are shown verbatim with credit:
 * some projects are CC BY-NC-ND 4.0, so no AI summaries or rewrites of DIPAS text.
 */
export const surveys = participation.table(
  "surveys",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    districts: text("districts"),
    themes: text("themes"),
    status: text("status").notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    responsible: text("responsible"),
    link: text("link"),
    contributions: integer("contributions"),
    comments: integer("comments"),
    documentation: jsonb("documentation").$type<{ name?: string; url?: string }[]>(),
    lat: doublePrecision("lat"),
    lon: doublePrecision("lon"),
    geom: geometry("geom"),
    lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("surveys_geom_idx").using("gist", t.geom)]
)

/**
 * Formal participation with a deadline: land-use plans on DiPlanBeteiligung and projects on the UVP portal.
 * Official texts only, shown as published (no AI rewrites); see hearings.ts.
 */
export const hearings = participation.table(
  "hearings",
  {
    id: text("id").primaryKey(),
    source: text("source").notNull(),
    title: text("title").notNull(),
    about: text("about"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    responsible: text("responsible"),
    link: text("link").notNull(),
    notice: text("notice"),
    hearingAt: timestamp("hearing_at", { withTimezone: true }),
    /** auslegung | plandiskussion | planfeststellung */
    kind: text("kind").notNull().default("auslegung"),
    place: text("place"),
    planKey: text("plan_key"),
    objectionUntil: timestamp("objection_until", { withTimezone: true }),
    bezirk: text("bezirk"),
    lat: doublePrecision("lat"),
    lon: doublePrecision("lon"),
    /** Point (DiPlan) or the project's bounding box (UVP). */
    geom: geometry("geom"),
    lastSeen: timestamp("last_seen", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("hearings_geom_idx").using("gist", t.geom), index("hearings_ends_idx").on(t.endsAt)]
)
