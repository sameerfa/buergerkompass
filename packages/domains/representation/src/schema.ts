import { integer, pgSchema, text, timestamp } from "drizzle-orm/pg-core"

export const representation = pgSchema("representation")

/** Sitting members of the Bürgerschaft: from its handbook, Wikipedia as fallback. */
export const mandates = representation.table("mandates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  party: text("party"),
  constituencyNo: text("constituency_no"),
  constituencyLabel: text("constituency_label"),
  listPosition: integer("list_position"),
  mandateWon: text("mandate_won"),
  profileUrl: text("profile_url"),
  /** "handbook" (Handbuch der Bürgerschaft) or "wikipedia" (fallback). */
  source: text("source").default("wikipedia").notNull(),
  /** Seat change as the handbook writes it, e.g. "nachgerückt". */
  note: text("note"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
})
