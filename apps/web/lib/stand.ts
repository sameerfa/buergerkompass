// "Wo steht es?": the fixed steps of a matter with the papers hung under them (docs/DESIGN.md, "Detail page").
// The order never changes. A step that was skipped is left out, never ticked. Pure, so it can be tested.
import type { DetailView, Localized, Ref, TimelineStep } from "@workspace/shared-kernel"

import { pageTypeOf } from "./page-type"

export type StandEntry = { label: Localized; date?: Localized; source?: Ref }
export type StandStep = { key: string; label: Localized; done: boolean; entries: StandEntry[] }
export type Stand = {
  steps: StandStep[]
  /** The last step reached. */
  current: number
  /** Open steps of a paper: we only know that nothing is published. Minutes come weeks later, some results are unclear. */
  unknown: boolean
  /** Decisions only: where it stands in a word or two, shown on top of the page. */
  headline?: Localized
}

const L = (de: string, en: string): Localized => ({ de, en })

type Phase = "gefordert" | "beraten" | "entschieden" | "umgesetzt" | "antwort"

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
const reached = (s: TimelineStep) => s.state !== "later" && (phaseOf(s.label) !== "umgesetzt" || Boolean(s.source))

const DATE = /\d{1,2}\.? \S+ \d{4}$/
const NUMBER = /^(?:\d{2}-\d+(?:\.\d+)*|(?:Drucksache|paper) .+)$/i

/** "12. Nov. 2026 · 22-2763.1" → the date for the right column, and what else is worth saying. The number stays in "Alle Details". */
function split(text: Localized | undefined): { date?: Localized; rest: Localized | null } {
  const de = text?.de.split(" · ") ?? []
  const en = text?.en.split(" · ") ?? []
  const at = de.findIndex((p) => DATE.test(p))
  const date = at >= 0 ? L(de[at]!.match(DATE)![0], en[at]?.match(DATE)?.[0] ?? de[at]!.match(DATE)![0]) : undefined
  const keep = (list: string[]) => list.filter((p, i) => i !== at && p && !NUMBER.test(p)).join(", ")
  return { date, rest: keep(de) ? L(keep(de), keep(en) || keep(de)) : null }
}

const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function entryOf(s: TimelineStep, fallback?: Localized): StandEntry {
  const { date, rest } = split(s.text)
  // The step's own name ("Gefordert") says nothing new under the step; "Entschieden: beschlossen" keeps its result.
  const own = /^(Gefordert|Eingebracht|In Beratung|Im Ausschuss|Entschieden)$/.test(s.label.de)
  const label = own ? null : L(upper(s.label.de.replace(/^Entschieden: /, "")), upper(s.label.en.replace(/^Decided: /, "")))
  const parts = [label, rest].filter((x): x is Localized => Boolean(x))
  const shown = parts.length ? L(parts.map((p) => p.de).join(", "), parts.map((p) => p.en).join(", ")) : (fallback ?? s.label)
  return { label: shown, date, source: s.source }
}

/** Keeps the order; drops steps that were skipped (nothing recorded, but a later one is reached). */
function build(steps: StandStep[]): Pick<Stand, "steps" | "current" | "unknown"> {
  const last = steps.map((s) => s.done).lastIndexOf(true)
  const kept = steps.filter((s, i) => s.done || i > last)
  return { steps: kept, current: kept.map((s) => s.done).lastIndexOf(true), unknown: true }
}

function decision(v: DetailView): Stand | null {
  const events = (v.timeline ?? []).filter(reached)
  if (!events.length) return null
  const by: Record<Exclude<Phase, "antwort">, StandEntry[]> = { gefordert: [], beraten: [], entschieden: [], umgesetzt: [] }
  const who = v.facts.find((f) => f.label.de === "Wer hat's eingebracht?")?.value
  let last = "gefordert" as keyof typeof by
  const ORDER = ["gefordert", "beraten", "entschieden", "umgesetzt"] as const
  events.forEach((e, i) => {
    // A "Vorlage" that follows another paper reports what a committee or the office made of it; it asks for nothing new.
    const p = i > 0 && e.label.de === "Vorlage vom Amt" ? "beraten" : phaseOf(e.label)
    // A reply after the vote says what came of it; before the vote it is part of the discussion.
    const at: keyof typeof by = p === null || p === "antwort" ? (last === "entschieden" || last === "umgesetzt" ? "umgesetzt" : last) : p
    by[at].push(entryOf(e, at === "gefordert" ? who : undefined))
    if (ORDER.indexOf(at) > ORDER.indexOf(last)) last = at
  })
  const verdict = events.filter((e) => phaseOf(e.label) === "entschieden").map((e) => `${e.label.de} ${e.text?.de ?? ""}`).at(-1) ?? ""
  const withdrawn = /zurückgezogen|erledigt/i.test(verdict)
  const rejected = /abgelehnt/i.test(verdict)
  const finished = v.step === "fertig"
  const reported = by.umgesetzt.length > 0
  const steps: StandStep[] = [
    { key: "gefordert", label: L("Gefordert", "Requested"), done: by.gefordert.length > 0, entries: by.gefordert },
    { key: "beraten", label: L("Beraten", "Discussed"), done: by.beraten.length > 0, entries: by.beraten },
    { key: "entschieden", label: L("Entschieden", "Decided"), done: by.entschieden.length > 0, entries: by.entschieden },
  ]
  // A report is an answer, not proof that it was done: the step only says "Umgesetzt" ticked when it is finished.
  if (reported && !finished) steps.push({ key: "rueckmeldung", label: L("Rückmeldung", "Reply"), done: true, entries: by.umgesetzt })
  else if (!rejected && !withdrawn) steps.push({ key: "umgesetzt", label: L("Umgesetzt", "Done"), done: finished, entries: by.umgesetzt })
  const headline = finished
    ? L("Umgesetzt", "Done")
    : withdrawn
      ? L("Zurückgezogen oder erledigt", "Withdrawn or closed")
      : rejected
        ? L("Abgelehnt", "Rejected")
        : by.entschieden.length
          ? L("Beschlossen", "Adopted")
          : L("Noch kein Ergebnis bekannt", "No result known yet")
  return { ...build(steps), headline }
}

function request(v: DetailView): Stand {
  const events = (v.timeline ?? []).filter(reached)
  const first: StandEntry = { label: L("Eingabe ansehen", "See the request"), source: v.ref }
  const discussed: StandEntry[] = []
  const answers: StandEntry[] = []
  events.forEach((e, i) => {
    const p = phaseOf(e.label)
    if (i === 0) first.date = split(e.text).date
    else if (p === "antwort" || p === "umgesetzt") answers.push(entryOf(e))
    else discussed.push(entryOf(e))
  })
  // Most requests are only noted: no paper of their own, but the meeting is on record.
  const seen = v.contacts?.council
  const met = Boolean(seen?.last)
  return build([
    { key: "eingereicht", label: L("Eingereicht", "Submitted"), done: true, entries: [first] },
    { key: "beraten", label: L("Beraten", "Discussed"), done: discussed.length > 0 || met, entries: discussed.length || !met ? discussed : [{ label: L(seen!.committee ?? seen!.name, seen!.committee ?? seen!.name) }] },
    { key: "antwort", label: L("Antwort", "Reply"), done: answers.length > 0, entries: answers },
  ])
}

function plan(v: DetailView): Stand | null {
  if (v.stage === "done" && !v.timeline?.some((s) => s.label.de === "Plan gilt")) return null
  const inForce = v.stage === "done"
  const join = v.facts.find((f) => f.label.de === "Kann ich mitreden?")?.value.de ?? ""
  return { ...build([
    { key: "planung", label: L("In Planung", "Being planned"), done: true, entries: [] },
    { key: "ausgelegt", label: L("Ausgelegt", "On display"), done: /Auslegung|liegt öffentlich aus/.test(join), entries: [] },
    { key: "gilt", label: L("Plan gilt", "In force"), done: inForce, entries: [] },
  ]), unknown: false }
}

export function standOf(v: DetailView): Stand | null {
  if (v.partial) return null
  switch (pageTypeOf(v)) {
    case "entscheidung":
      return decision(v)
    case "anliegen":
      return request(v)
    case "bplan":
      return plan(v)
    default:
      return null
  }
}

/** Whether one of the steps already opens the matter's own paper, so the page needs no second way to it. */
export const opensOwnSource = (s: Stand | null, ref: Ref) => Boolean(s?.steps.some((x) => x.entries.some((e) => e.source?.domain === ref.domain && e.source.id === ref.id)))
