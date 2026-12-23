// Which step a timeline label belongs to, and how a matter ended. Pure, so it can be tested.
import type { DetailView, Localized, TimelineStep } from "@workspace/shared-kernel"

export type Phase = "gefordert" | "beraten" | "entschieden" | "umgesetzt" | "antwort"

/** Timeline labels are fixed words from the domains (stepLabelOf, resultLabel, parliament's timeline). */
const PHASES: [RegExp, Phase][] = [
  [/^(Gefordert|Eingebracht|Anliegen eingereicht|Vorlage vom Amt)/, "gefordert"],
  [/^(Ausschuss|Im Ausschuss|In Beratung|Wird weiter beraten|Vertagt)/, "beraten"],
  [/^(Entschieden|Zurückgezogen|Erledigt)/, "entschieden"],
  [/^(Umsetzung|Wird umgesetzt|Der Senat hat berichtet)/, "umgesetzt"],
  [/^(Stellungnahme|Beantwortet)/, "antwort"],
]

export const phaseOf = (label: Localized): Phase | null => PHASES.find(([re]) => re.test(label.de))?.[1] ?? null

/** Reached: a document backs it. Carrying something out has no document until someone reports. */
export const reached = (s: TimelineStep) => s.state !== "later" && (phaseOf(s.label) !== "umgesetzt" || Boolean(s.source))

/** How the last recorded decision ended the matter; null while there is none, or when it passed. */
export function endOf(v: DetailView): "rejected" | "withdrawn" | null {
  const verdict = (v.timeline ?? []).filter((s) => reached(s) && phaseOf(s.label) === "entschieden").at(-1)
  const said = `${verdict?.label.de ?? ""} ${verdict?.text?.de ?? ""}`
  return /zurückgezogen|erledigt/i.test(said) ? "withdrawn" : /abgelehnt/i.test(said) ? "rejected" : null
}

/** Ended, and not discussed again since. */
export function isOver(v: DetailView): boolean {
  const phases = (v.timeline ?? []).filter(reached).map((s) => phaseOf(s.label))
  return endOf(v) !== null && phases.lastIndexOf("entschieden") > phases.lastIndexOf("beraten")
}
