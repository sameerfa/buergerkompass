import { sql } from "drizzle-orm"
import { doublePrecision, index, pgSchema, text, timestamp } from "drizzle-orm/pg-core"
import { geometry } from "@workspace/db"

export const area = pgSchema("area")

/**
 * Hamburg's official house coordinates (gages_vereinfacht/hauskoordinaten, dl-de/by-2.0).
 * Filled lazily on first lookup of an address, or in bulk with `pnpm --filter @workspace/area import:addresses`.
 * Only the server sees this; the app never stores a user's address.
 */
export const addresses = area.table(
  "addresses",
  {
    id: text("id").primaryKey(),
    street: text("street").notNull(),
    number: text("number").notNull(),
    postcode: text("postcode"),
    stadtteil: text("stadtteil"),
    ortsteil: text("ortsteil"),
    bezirk: text("bezirk").notNull(),
    wkBu: text("wk_bu"),
    wkBt: text("wk_bt"),
    wkBv: text("wk_bv"),
    pk: text("pk"),
    school: text("school"),
    finanzamt: text("finanzamt"),
    amtsgericht: text("amtsgericht"),
    lat: doublePrecision("lat").notNull(),
    lon: doublePrecision("lon").notNull(),
    geom: geometry("geom").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("addresses_street_number_idx").on(sql`lower(${t.street})`, sql`lower(${t.number})`),
    index("addresses_geom_idx").using("gist", t.geom),
  ]
)

/**
 * Street register (gages_vereinfacht/strassen), used for address suggestions and to place
 * council papers that name a street. One point per entry; long streets have one entry per Ortsteil.
 */
export const streets = area.table(
  "streets",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    label: text("label"),
    lat: doublePrecision("lat"),
    lon: doublePrecision("lon"),
    /** From the Ortsteil number in the label ("(OT 0603)" → Bergedorf). */
    bezirk: text("bezirk"),
  },
  (t) => [index("streets_name_idx").on(sql`lower(${t.name}) text_pattern_ops`)]
)

/** The 7 Bezirke (verwaltungsgrenzen/bezirke), for "Mein Bezirk". */
export const bezirke = area.table(
  "bezirke",
  {
    name: text("name").primaryKey(),
    geom: geometry("geom").notNull(),
  },
  (t) => [index("bezirke_geom_idx").using("gist", t.geom)]
)
