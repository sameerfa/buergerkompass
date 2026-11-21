import { sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchJson } from "@workspace/db/http"
import { isStale, track } from "@workspace/db/ops"

import { mandates } from "./schema"

/** abgeordnetenwatch: Hamburg = parliament 3, "Hamburg 2025 - 2029" = period 162. */
export const PERIOD = 162
const API = `https://www.abgeordnetenwatch.de/api/v2/candidacies-mandates?parliament_period=${PERIOD}&type=mandate&range_end=1000`

type Mandate = {
  id: number
  label?: string
  politician?: { id?: number; label?: string; abgeordnetenwatch_url?: string }
  electoral_data?: {
    list_position?: number | null
    mandate_won?: string | null
    constituency?: { id?: number; label?: string } | null
  } | null
  fraction_membership?: { fraction?: { label?: string }; valid_until?: string | null }[] | null
  end_date?: string | null
}

/** "SPD (Hamburg 2025 - 2029)" → "SPD" */
export function fractionName(label?: string): string | null {
  return label ? label.replace(/\s*\(.*\)\s*$/, "").trim() : null
}

/** "1 - Hamburg-Mitte (Bürgerschaftswahl Hamburg 2025)" → "1" */
export function constituencyNo(label?: string | null): string | null {
  return label?.match(/^\s*(\d+)\b/)?.[1] ?? null
}

/** Mandates change rarely: weekly is enough. */
export async function ingestMandates(force = false) {
  if (!force && !(await isStale("representation:mandates", 7 * 24 * 3600 * 1000))) {
    return { id: "representation:mandates", ok: true, skipped: true }
  }
  return track("representation:mandates", async () => {
    const res = await fetchJson<{ data: Mandate[] }>(API)
    let n = 0
    for (const m of res.data ?? []) {
      if (m.end_date) continue
      const current = m.fraction_membership?.find((f) => !f.valid_until) ?? m.fraction_membership?.[0]
      const label = m.electoral_data?.constituency?.label ?? null
      const row = {
        id: String(m.id),
        name: m.politician?.label ?? m.label ?? "?",
        party: fractionName(current?.fraction?.label),
        constituencyNo: constituencyNo(label),
        constituencyLabel: label ? label.replace(/\s*\(.*\)\s*$/, "") : null,
        listPosition: m.electoral_data?.list_position ?? null,
        mandateWon: m.electoral_data?.mandate_won ?? null,
        profileUrl: m.politician?.abgeordnetenwatch_url ?? null,
        updatedAt: new Date(),
      }
      await db()
        .insert(mandates)
        .values(row)
        .onConflictDoUpdate({
          target: mandates.id,
          set: {
            name: sql`excluded.name`,
            party: sql`excluded.party`,
            constituencyNo: sql`excluded.constituency_no`,
            constituencyLabel: sql`excluded.constituency_label`,
            listPosition: sql`excluded.list_position`,
            mandateWon: sql`excluded.mandate_won`,
            profileUrl: sql`excluded.profile_url`,
            updatedAt: sql`excluded.updated_at`,
          },
        })
      n++
    }
    if (n === 0) throw new Error("abgeordnetenwatch returned no mandates")
    return n
  })
}
