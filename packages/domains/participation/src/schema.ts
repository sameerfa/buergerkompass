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
