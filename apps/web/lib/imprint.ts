// Impressum / Legal notice. The providers' names, addresses and phone number live in the database
// (ops.imprint), never in the repo. Pure, so it can be tested; lib/server/imprint.ts loads the row.
import type { ImprintDetails } from "@workspace/db/ops"

const filled = (p: { name: string; address: string[] }) => Boolean(p.name.trim() && p.address.length && p.address.every((l) => l.trim()))

/**
 * What is legally missing, or null when the details can be shown. The pages show either complete
 * details or "Angaben folgen", never half of them.
 */
export function imprintProblem(row: ImprintDetails | undefined): string | null {
  if (!row) return "no row in ops.imprint"
  if (!row.providers.length || !row.providers.every(filled)) return "a provider has no name or postal address"
  if (!row.editors.every(filled)) return "an editor has no name or postal address"
  // § 18 Abs. 2 MStV: with several responsible people, each one's part must be stated.
  if (row.editors.length > 1 && !row.editors.every((e) => e.part?.de.trim() && e.part.en.trim())) return "several editors, but not everyone's part is stated"
  return null
}
