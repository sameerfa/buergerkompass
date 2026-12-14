import { and, inArray, sql } from "drizzle-orm"

import { results } from "./schema"

/** Results worth explaining: decided or sent to a committee. Not elections, petitions or notes taken. */
export const SHOWN_KINDS = ["angenommen", "abgelehnt", "ueberwiesen"] as const
export const shownResult = and(
  inArray(results.kind, [...SHOWN_KINDS]),
  sql`${results.drucksache} is not null`,
  sql`coalesce(${results.section}, '') not ilike 'wahl%'`,
  // A committee report's own line; the paper it covers has its own row (results.report).
  sql`coalesce(${results.title}, '') not ilike 'Bericht de%'`,
  // Senate reports on earlier requests are shown on that request, not as items of their own.
  sql`cardinality(${results.answers}) = 0`
)

