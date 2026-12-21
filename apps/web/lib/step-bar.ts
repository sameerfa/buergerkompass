import type { Stage, Step } from "@workspace/shared-kernel"

/** Position on the four-step bar in the sheet (Gefordert, In Beratung, Entschieden, Umgesetzt); null = no bar (questions, updates). */
export function barOf(step?: Step, stage?: Stage): number | null {
  switch (step) {
    case "gefordert":
      return 1
    case "beratung":
      return 2
    case "entschieden":
    case "umsetzung":
      return 3
    case "fertig":
      return 4
  }
  if (stage === "planned") return 2
  if (stage === "underway") return 3
  if (stage === "done") return 4
  return null
}
