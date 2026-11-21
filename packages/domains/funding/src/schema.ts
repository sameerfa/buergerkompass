import { boolean, date, index, integer, numeric, pgSchema, text } from "drizzle-orm/pg-core"

export const funding = pgSchema("funding")

/**
 * Grants (Zuwendungen) from the Transparenzportal, CC0. The source rows are decisions; we keep one
 * row per grant (INEZ number) = its latest decision, and drop grants whose latest decision is a
 * Rückforderung or Aufhebung. Private individuals are stored with recipientPublic = false and never shown by name.
 */
export const grants = funding.table(
  "grants",
  {
    inez: text("inez").primaryKey(),
    decidedOn: date("decided_on"),
    year: integer("year"),
    decisionKind: text("decision_kind"),
    recipient: text("recipient"),
    recipientPublic: boolean("recipient_public").default(true).notNull(),
    authority: text("authority"),
    office: text("office"),
    purpose: text("purpose"),
    periodFrom: date("period_from"),
    periodTo: date("period_to"),
    kind: text("kind"),
    amount: numeric("amount", { precision: 14, scale: 2, mode: "number" }),
  },
  (t) => [index("grants_authority_idx").on(t.authority), index("grants_year_idx").on(t.year)]
)
