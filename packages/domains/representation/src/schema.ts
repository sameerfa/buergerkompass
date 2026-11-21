import { integer, pgSchema, text, timestamp } from "drizzle-orm/pg-core"

export const representation = pgSchema("representation")

/** Bürgerschaft mandates, period "Hamburg 2025 - 2029" (abgeordnetenwatch API v2, CC0). */
export const mandates = representation.table("mandates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  party: text("party"),
  constituencyNo: text("constituency_no"),
  constituencyLabel: text("constituency_label"),
  listPosition: integer("list_position"),
  mandateWon: text("mandate_won"),
  profileUrl: text("profile_url"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
})
