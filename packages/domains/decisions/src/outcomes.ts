import { formatDate, type Localized, type TimelineStep } from "@workspace/shared-kernel"

import { trackOf } from "./kinds"

/**
 * What a committee or the Bezirksversammlung decided on a paper, from the "Beratungsreihenfolge" on its
 * bv-hh page. The wordings are ALLRIS's own, a fixed handful per Bezirk (all seven are covered, same list
 * as bv-hh's AgendaItem::OUTCOMES). An unknown wording counts as no result rather than a guess.
 */
export type OutcomeKind = "noted" | "adopted" | "amended" | "referred" | "postponed" | "rejected" | "withdrawn" | "closed"

/**
 * One meeting's result. `date` is an ISO day, `decision` the official wording. On a recommendation the wording is
 * about the recommendation, not the motion: `on` says when that differs. "against": it recommends turning the
 * motion down, so "beschlossen" means rejected. "unclear": the page doesn't say which way, so there is no result.
 */
export type Outcome = { date: string; body: string; decision: string; on?: "against" | "unclear" }

const WORDINGS: Record<string, OutcomeKind> = {
  "zur Kenntnis genommen": "noted",
  "ungeändert beschlossen": "adopted",
  beschlossen: "adopted",
  "ungeändert beschlossen / überwiesen": "adopted",
  "geändert beschlossen": "amended",
  "geändert beschlossen / überwiesen": "amended",
  überwiesen: "referred",
  "an Ausschuss überwiesen": "referred",
  "an Fachausschuss verwiesen": "referred",
  vertagt: "postponed",
  "vertagt / verbleibt": "postponed",
  zurückgestellt: "postponed",
  abgelehnt: "rejected",
  zurückgezogen: "withdrawn",
  // One wording for two endings (Wandsbek uses it for citizens' requests that were dealt with): say both.
  "zurückgezogen / erledigt": "closed",
}

export function outcomeKind(decision: string): OutcomeKind | null {
  return Object.hasOwn(WORDINGS, decision) ? WORDINGS[decision]! : null
}

/** What a recorded result means for the motion itself; null when it says nothing or can't be told. */
export function kindOf(o: Outcome): OutcomeKind | null {
  const kind = outcomeKind(o.decision)
  if (!o.on || (kind !== "adopted" && kind !== "amended" && kind !== "rejected")) return kind
  // Changing a recommendation to turn something down can mean anything.
  if (o.on === "unclear" || kind === "amended") return null
  return "rejected"
}

/** The Bezirksversammlung itself, or the Hauptausschuss, which decides in its place (§ 15 Abs. 3 BezVG). */
export function isCouncil(body: string): boolean {
  return /^(Bezirksversammlung|Hauptausschuss)(?!\p{L})/u.test(body)
}

type Row = { id: string; number: string | null; kind: string | null; publishedAt: Date | null; outcomes?: Outcome[] | null }

export type Result = {
  paper: string
  date: string
  body: string
  kind: Exclude<OutcomeKind, "noted">
  /** The council's last word: passed or rejected; or the matter was withdrawn or closed. A committee's vote never is. */
  final: boolean
}

const root = (n: string) => n.trim().replace(/(\.\d+)+$/, "")
const day = (d: Date | null) => d?.toISOString().slice(0, 10) ?? ""

/**
 * The results that say something about the matter, oldest first. Only papers one votes on count: the lead's own
 * number and committee recommendations. A reply "zur Kenntnis genommen", or a proposal that merely names the
 * motion, decides nothing about it. A postponement only shows while nothing came after it.
 */
export function resultsOf(group: Row[], lead: Row): Result[] {
  const own = lead.number ? root(lead.number) : null
  const all = new Map<string, Result>()
  for (const r of group) {
    const t = trackOf(r.kind)
    const counts = t === "empfehlung" || ((t === "antrag" || t === "eingabe" || t === "vorlage") && (r.id === lead.id || (own !== null && r.number !== null && root(r.number) === own)))
    if (!counts) continue
    for (const o of r.outcomes ?? []) {
      const kind = kindOf(o)
      if (!kind || kind === "noted") continue
      // A motion and its recommendation voted on together are one vote.
      all.set(`${o.date}|${o.body}|${kind}`, {
        paper: r.id,
        date: o.date,
        body: o.body,
        kind,
        final: kind === "withdrawn" || kind === "closed" || (isCouncil(o.body) && (kind === "adopted" || kind === "amended" || kind === "rejected")),
      })
    }
  }
  const sorted = [...all.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : Number(a.final) - Number(b.final)))
  return sorted.filter((r, i) => r.kind !== "postponed" || i === sorted.length - 1)
}

/** The decision the matter stands on: the council's latest vote, if there is one. */
export function finalOf(results: Result[]): Result | null {
  return results.filter((r) => r.final).at(-1) ?? null
}

/** Neutral wording: a rejection reads like an approval, no colour, no judgement. */
export function resultLabel(r: Result): Localized {
  const council = isCouncil(r.body)
  switch (r.kind) {
    case "adopted":
      return council ? { de: "Entschieden: beschlossen", en: "Decided: passed" } : { de: "Ausschuss stimmt zu", en: "Committee agrees" }
    case "amended":
      return council ? { de: "Entschieden: mit Änderungen beschlossen", en: "Decided: passed with changes" } : { de: "Ausschuss stimmt mit Änderungen zu", en: "Committee agrees with changes" }
    case "rejected":
      return council ? { de: "Entschieden: abgelehnt", en: "Decided: rejected" } : { de: "Ausschuss lehnt ab", en: "Committee rejects" }
    case "referred":
      return { de: "Wird weiter beraten", en: "Passed on for discussion" }
    case "postponed":
      return { de: "Vertagt", en: "Postponed" }
    case "withdrawn":
      return { de: "Zurückgezogen", en: "Withdrawn" }
    case "closed":
      return { de: "Erledigt oder zurückgezogen", en: "Dealt with or withdrawn" }
  }
}

/** One timeline step per result; it opens the paper that was voted on. */
export function resultStep(r: Result): TimelineStep {
  const on = formatDate(r.date)
  const where = r.kind === "referred" ? { de: `${r.body}, an einen Ausschuss überwiesen`, en: `${r.body}, sent to a committee` } : { de: r.body, en: r.body }
  return { label: resultLabel(r), text: { de: `${on.de} · ${where.de}`, en: `${on.en} · ${where.en}` }, state: "done", source: { domain: "decisions", id: r.paper } }
}

/** The recorded results of one paper for the draft prompt: the official wording, or what it means where that is the opposite. */
export function resultLines(outcomes: Outcome[] | null | undefined): string[] {
  return (outcomes ?? []).filter((o) => kindOf(o)).map((o) => `${o.date} · ${o.body}: ${o.on === "against" && kindOf(o) === "rejected" ? "abgelehnt" : o.decision}`)
}

/** Whether two readings of a page differ in what was voted (taking note is no news). */
export function votesChanged(before: Outcome[] | null | undefined, after: Outcome[]): boolean {
  const key = (os: Outcome[] | null | undefined) =>
    (os ?? [])
      .filter((o) => (kindOf(o) ?? "noted") !== "noted")
      .map((o) => `${o.date}|${o.body}|${kindOf(o)}`)
      .sort()
      .join("\n")
  return key(before) !== key(after)
}

const DAY = 24 * 3600 * 1000

/**
 * Whether a paper's page should be read (again) for a result. Minutes appear weeks after a meeting, so an
 * undecided paper is looked at every 3 days in its first two months, weekly up to half a year, then monthly
 * until it is a year and a half old. Papers nobody votes on are never due.
 */
export function dueForResult(r: { kind: string | null; publishedAt: Date | null; bodyAt: Date | null; outcomes?: Outcome[] | null }, now: number): boolean {
  const t = trackOf(r.kind)
  if (t !== "antrag" && t !== "eingabe" && t !== "empfehlung" && t !== "vorlage") return false
  const age = r.publishedAt ? now - r.publishedAt.getTime() : Infinity
  if (age > 548 * DAY) return false
  if (!r.bodyAt) return true
  // Never read for results (stored before results were kept): soon, but a page that just failed can wait a day.
  const wait = !r.outcomes ? 1 : age < 60 * DAY ? 3 : age < 183 * DAY ? 7 : 30
  return now - r.bodyAt.getTime() >= wait * DAY
}

/** The newest thing that happened in a matter: its last paper or its last result (ISO day). */
export function lastDateOf(group: Row[], results: Result[]): string | undefined {
  return [...group.map((r) => day(r.publishedAt)), ...results.map((r) => r.date)].sort().at(-1) || undefined
}
