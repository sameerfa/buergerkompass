import { badgeOverclaims } from "@workspace/drafts/checks"
import { formatDate, forYouLabelOf, type ListItem, type Localized, type Step, type TimelineStep } from "@workspace/shared-kernel"

import { partiesOf, STEP_OF, trackOf, type Track } from "./kinds"
import { finalOf, lastDateOf, resultLabel, resultsOf, resultStep, type Outcome } from "./outcomes"

/**
 * One matter ("Vorgang") across its papers: a motion, the committee's recommendation, the
 * authority's reply. Papers are joined only when they belong together for sure:
 *   1. the district number continues the same root (22-2066 → 22-2066.1 → 22-2066.1.1), or
 *   2. a paper names another paper's number in its title or excerpt ("Drs. 22-2901").
 * A matching title alone never joins papers: "Bezirkliche Sondermittel" is a different motion
 * every time. An older motion with the same title and the same submitters is only linked.
 */

export type VorgangRow = {
  id: string
  number: string | null
  title: string
  kind: string | null
  bezirk: string | null
  excerpt: string | null
  publishedAt: Date | null
  /** Votes recorded for the paper, and when the last one was seen (see outcomes.ts). */
  outcomes?: Outcome[] | null
  outcomeAt?: Date | null
  /** The paper's full text, once its page was read. */
  body?: string | null
}

/** "22-2066.1.1" → "22-2066". */
export function rootOf(number: string): string {
  return number.trim().replace(/(\.\d+)+$/, "")
}

/** District paper numbers named in a text, as roots ("Drs. 22-2901.1" → "22-2901"). */
export function refsOf(text: string | null | undefined): string[] {
  if (!text) return []
  return [...new Set([...text.matchAll(/(?<![\d.-])(\d{2}-\d{4})(?:\.\d+)*(?![\d-])/g)].map((m) => m[1]!))]
}

/** The title without the paper type and submitter ("… - Antrag der CDU-Fraktion"). */
export function normTitle(title: string): string {
  return title
    .replace(/\s+[-–]?\s*(Antrag|Beschlussempfehlung|Stellungnahme|Antwort|Mitteilung|Eingabe|Interfraktioneller Antrag|Gemeinsamer Antrag|Bericht)\b.*$/i, "")
    .replace(/[^a-zäöüß0-9 ]/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}

const keyOf = (bezirk: string | null, root: string) => `${bezirk ?? ""}|${root}`

/** Paper tracks that open a matter of their own, even when they name an older paper. */
const OPENS_MATTER = new Set(["antrag", "eingabe", "frage"])

/** A paper naming more numbers than this is a collection (e.g. the funds list) and joins nothing by reference. */
const MAX_REFS = 2

/** Groups papers into matters. Each group is sorted oldest first; groups come in input order of their first paper. */
export function groupPapers<R extends VorgangRow>(rows: R[]): R[][] {
  const parent = new Map<string, string>()
  const find = (k: string): string => {
    let p = parent.get(k) ?? k
    while (p !== (parent.get(p) ?? p)) p = parent.get(p)!
    parent.set(k, p)
    return p
  }
  const union = (a: string, b: string) => {
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(rb, ra)
  }
  const keyOfRow = (r: R) => (r.number ? keyOf(r.bezirk, rootOf(r.number)) : `id|${r.id}`)
  const known = new Set(rows.map(keyOfRow))
  for (const r of rows) {
    const own = keyOfRow(r)
    find(own)
    // A new motion, request or question that names an older paper starts a matter of its own
    // ("follow-up to Drs. 22-2771"); only replies, recommendations and updates join the one they name.
    if (OPENS_MATTER.has(trackOf(r.kind) ?? "")) continue
    const refs = refsOf(`${r.title} ${r.excerpt ?? ""}`).filter((n) => !r.number || n !== rootOf(r.number))
    if (refs.length > MAX_REFS) continue
    for (const n of refs) {
      const k = keyOf(r.bezirk, n)
      if (known.has(k)) union(own, k)
    }
  }
  const groups = new Map<string, R[]>()
  for (const r of rows) {
    const g = find(keyOfRow(r))
    groups.set(g, [...(groups.get(g) ?? []), r])
  }
  return [...groups.values()].map((g) => g.sort(byDateThenNumber))
}

function byDateThenNumber(a: VorgangRow, b: VorgangRow): number {
  const d = (a.publishedAt?.getTime() ?? 0) - (b.publishedAt?.getTime() ?? 0)
  if (d !== 0) return d
  return (a.number ?? "").localeCompare(b.number ?? "", "de", { numeric: true })
}

/** The paper the matter is about: the first motion, request or proposal, else the oldest paper. */
export function leadOf<R extends VorgangRow>(group: R[]): R {
  return group.find((r) => ["antrag", "eingabe", "vorlage", "frage"].includes(trackOf(r.kind) ?? "")) ?? group[0]!
}

/**
 * The matter's step. A vote of the council decides it, whatever paper came last; any other vote means it is being
 * discussed. Without votes: the newest paper that has a step (a reply keeps the step it answers).
 */
export function stepOfGroup(group: VorgangRow[]): Step | undefined {
  const results = resultsOf(group, leadOf(group))
  if (finalOf(results)) return "entschieden"
  if (results.length) return "beratung"
  return [...group].reverse().map((r) => STEP_OF[trackOf(r.kind) ?? "info"]).find(Boolean)
}

/**
 * True when the newest paper is an update that reports the council's vote ("Der Hauptausschuss hat in seiner Sitzung
 * am 01.12.2026 … zugestimmt"), for votes that never show up in the recorded results. Only its opening line counts:
 * further down, papers mention older votes and votes they ask for.
 */
export function voteReported(group: VorgangRow[]): boolean {
  const last = group[group.length - 1]
  if (!last || trackOf(last.kind) !== "info") return false
  const opening = (last.body ?? "").trim().split("\n")[0]!
  return /^(Der Hauptausschuss|Die Bezirksversammlung)(?!\p{L}).{0,200}? in (seiner|ihrer) Sitzung (am|vom) \d.*(?<!\p{L})(beschlossen|zugestimmt|abgelehnt)(?!\p{L})/u.test(opening)
}

/** How much happened in a matter: its papers and the votes on them. "Beobachten" compares this number. */
export function eventsIn(group: VorgangRow[]): number {
  return group.length + resultsOf(group, leadOf(group)).filter((r) => r.kind !== "postponed").length
}

/** "Stellungnahme der Polizei Hamburg" → "Polizei Hamburg"; "des Bezirksamtes" → "Bezirksamt". */
export function replierOf(title: string): string | null {
  const m = title.match(/Stellungnahme\s+(?:der|des|vom|von)\s+(.+)$/i)
  if (!m) return null
  // Genitive of the first word back to the nominative: "des Bezirksamtes" → "Bezirksamt".
  const who = m[1]!
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(\p{L}*(?:amt|betrieb))e?s(?!\p{L})/u, "$1")
    .replace(/^(\p{L}*ium)s(?!\p{L})/u, "$1")
  return who.length > 48 ? `${who.slice(0, 46).replace(/[\s,]+\S*$/, "")} …` : who
}

/** What a paper adds to the matter, as a timeline step label. */
export function stepLabelOf(track: Track | null, title: string): Localized {
  switch (track) {
    case "antrag":
      return { de: "Gefordert", en: "Requested" }
    case "eingabe":
      return { de: "Anliegen eingereicht", en: "Request submitted" }
    case "empfehlung":
      return { de: "Ausschuss empfiehlt", en: "Committee recommends" }
    case "vorlage":
      return { de: "Vorlage vom Amt", en: "Proposal by the office" }
    case "frage":
      return { de: "Frage gestellt", en: "Question asked" }
    case "antwort":
      return { de: "Beantwortet", en: "Answered" }
    default: {
      const who = replierOf(title)
      return who ? { de: `Stellungnahme: ${who}`, en: `Statement: ${who}` } : { de: "Info an die Politik", en: "Update to the council" }
    }
  }
}

/** The stored AI draft for a matter (decisions.matters), when it passed the checks. */
export type MatterTextsStored = {
  title: Localized | null
  badge: Localized | null
  about: Localized | null
  forYou: Localized | null
  next: Localized | null
  more?: Localized | null
  reviewed: boolean
  draftedAt?: Date
}

/**
 * One list entry for a matter. `items` are the papers' own entries (same order as `group`);
 * the lead paper keeps title, text and link, the timeline shows every paper, the date is the newest.
 */
export function mergeVorgang<R extends VorgangRow>(group: R[], items: ListItem[], related: R[] = [], draft?: MatterTextsStored): ListItem {
  const li = group.indexOf(leadOf(group))
  const lead = items[li]!
  const d = draft?.title && draft.about ? draft : undefined
  const results = resultsOf(group, group[li]!)
  const final = finalOf(results)
  if (group.length === 1 && related.length === 0 && !d && !results.length) return lead
  // Written before the vote: what it says about the state ("Gefordert", "würde") is no longer true.
  const stale = Boolean(results.length && d?.draftedAt && group.some((r) => r.outcomeAt && r.outcomeAt > d.draftedAt!))
  const last = group[group.length - 1]!
  const lastTrack = trackOf(last.kind)
  const paperSteps = group.map((r) => {
    const date = r.publishedAt?.toISOString().slice(0, 10)
    const on = date ? formatDate(date) : null
    const num = r.number ? ` · ${r.number}` : ""
    const step: TimelineStep = {
      label: stepLabelOf(trackOf(r.kind), r.title),
      text: on ? { de: `${on.de}${num}`, en: `${on.en}${num}` } : r.number ? { de: r.number, en: r.number } : undefined,
      state: "done",
      source: { domain: "decisions", id: r.id },
    }
    return { date: date ?? "", step }
  })
  // Papers and votes in one line, by date. A paper comes before a vote of the same day, and always before its own vote.
  const events = paperSteps.map((p) => ({ ...p, result: false }))
  for (const r of results) {
    const own = events.findIndex((e) => !e.result && e.step.source?.id === r.paper)
    let at = own + 1
    while (at < events.length && events[at]!.date <= r.date) at++
    events.splice(at, 0, { date: r.date, step: resultStep(r), result: true })
  }
  const newestEvent = events[events.length - 1]!
  const steps: TimelineStep[] = events.map((e) => (e === newestEvent ? { ...e.step, state: "now" } : e.step))
  if (final) {
    // A district vote is often a request to another authority, so what follows stays open.
    if (newestEvent.result && (final.kind === "adopted" || final.kind === "amended")) {
      steps.push({ label: { de: "Umsetzung", en: "Carrying it out" }, text: { de: "Kann folgen: Die zuständige Stelle sagt, ob und wie sie es umsetzt.", en: "May follow: the office in charge says whether and how it will be done." }, state: "later" })
    }
  }
  // Still open: the council has not voted on it yet as far as the papers show.
  else if (newestEvent.result || lastTrack === "antrag" || lastTrack === "eingabe" || lastTrack === "empfehlung" || lastTrack === "vorlage") {
    steps.push({ label: { de: "Entschieden", en: "Decided" }, text: { de: "Kann folgen: Abstimmung in der Bezirksversammlung.", en: "May follow: vote in the district council." }, state: "later" })
  }
  const lastItem = items[group.length - 1]!
  // The badge says what the newest paper says ("Polizei sieht keinen Grund für Tempo 30"); without a draft, who wrote it.
  // A badge that claims an outcome nobody recorded is not shown; a badge a person approved is.
  const step = stepOfGroup(group) ?? lead.step
  const overclaims = Boolean(d?.badge && !d.reviewed && badgeOverclaims(d.badge.de, { step, result: final?.kind, voteReported: voteReported(group) }))
  const latest = (stale || overclaims ? null : d?.badge) ?? (newestEvent.result ? newestEvent.step.label : null) ?? (group.length > 1 ? stepLabelOf(lastTrack, last.title) : (lead.view.status?.label ?? stepLabelOf(lastTrack, last.title)))
  const scopeNear = items.some((i) => i.scope === "near")
  const relatedFacts = related.map((r) => {
    const date = r.publishedAt?.toISOString().slice(0, 10)
    const on = date ? formatDate(date, "month") : null
    const what = trackOf(r.kind) === "antrag" ? { de: "Früherer Antrag", en: "Earlier motion" } : { de: "Früheres Papier", en: "Earlier paper" }
    return {
      label: { de: "Dazu gehört auch", en: "Related" },
      value: {
        de: `${what.de}${on ? ` vom ${on.de}` : ""}${r.number ? ` (${r.number})` : ""}`,
        en: `${what.en}${on ? ` from ${on.en}` : ""}${r.number ? ` (${r.number})` : ""}`,
      },
    }
  })
  const papersFact =
    group.length > 1
      ? [{
          label: { de: "Papiere in diesem Vorgang", en: "Papers in this matter" },
          value: {
            de: group.map((r, i) => `${r.number ?? "ohne Nummer"} (${items[i]!.view.status?.label.de ?? r.kind ?? "Papier"})`).join(", "),
            en: group.map((r, i) => `${r.number ?? "no number"} (${items[i]!.view.status?.label.en ?? r.kind ?? "paper"})`).join(", "),
          },
        }]
      : []
  const newest =
    !d && group.length > 1 && lastItem.view.about && lastItem !== lead
      ? [{ label: { de: "Neuester Stand", en: "Latest" }, value: lastItem.view.about }]
      : []
  const who = lead.view.facts.find((f) => f.label.de === "Wer hat's eingebracht?")?.value
  const lastDate = results.length ? lastDateOf(group, results) : lastItem.date
  // "Was sich für dich ändern soll" would be wrong for something turned down.
  const forYouLabel = final && final.kind !== "adopted" && final.kind !== "amended" ? { de: "Für dich", en: "For you" } : forYouLabelOf(step)
  return {
    ...lead,
    ...(d ? { short: d.title! } : {}),
    step,
    date: lastDate ?? lead.date,
    scope: scopeNear ? "near" : lead.scope,
    point: lead.point ?? items.find((i) => i.point)?.point,
    sub:
      group.length > 1 || d || results.length
        ? {
            de: [who?.de, latest.de, lastDate ? formatDate(lastDate, "month").de : null].filter(Boolean).join(" · "),
            en: [who?.en, latest.en, lastDate ? formatDate(lastDate, "month").en : null].filter(Boolean).join(" · "),
          }
        : lead.sub,
    view: {
      ...lead.view,
      ...(d
        ? {
            title: d.title!.de,
            about: d.about!,
            // Every matter draft has one since prompt version 7 ("Direkt ändert sich für dich nichts." where nothing changes).
            forYou: (stale ? null : d.forYou) ?? undefined,
            forYouLabel: d.forYou && !stale ? forYouLabel : undefined,
            next: (stale ? null : d.next) ?? undefined,
            more: d.more ?? undefined,
          }
        : {}),
      status: group.length > 1 || d || results.length ? { label: latest, tone: "neutral" } : lead.view.status,
      timeline: group.length > 1 || results.length ? steps : lead.view.timeline,
      aiDraft: (d ? !d.reviewed : items.some((i) => i.view.aiDraft)) || undefined,
      // Without a matter draft the paper's own "würde" text would stand under a finished vote.
      ...(!d && final ? { forYou: undefined, forYouLabel: undefined } : {}),
      facts: [...newest, ...results.map((r) => ({ label: { de: "Ergebnis", en: "Result" }, value: { de: `${resultLabel(r).de}, ${formatDate(r.date).de}, ${r.body}`, en: `${resultLabel(r).en}, ${formatDate(r.date).en}, ${r.body}` } })), ...lead.view.facts, ...papersFact, ...relatedFacts],
    },
  }
}

/**
 * Earlier matters with the same title and the same submitters (e.g. a motion re-submitted after
 * being sent back). Linked from the newer matter, never merged. Only when submitters are named.
 */
export function relatedOf<R extends VorgangRow>(groups: R[][]): Map<R[], R[]> {
  const out = new Map<R[], R[]>()
  const byTitle = new Map<string, R[][]>()
  for (const g of groups) {
    const lead = leadOf(g)
    if (trackOf(lead.kind) !== "antrag") continue
    const k = `${lead.bezirk ?? ""}|${normTitle(lead.title)}`
    byTitle.set(k, [...(byTitle.get(k) ?? []), g])
  }
  for (const gs of byTitle.values()) {
    if (gs.length < 2) continue
    for (const g of gs) {
      const lead = leadOf(g)
      const parties = partiesOf(lead.title).sort().join("+")
      if (!parties) continue
      const t = lead.publishedAt?.getTime() ?? 0
      const earlier = gs
        .filter((o) => o !== g && partiesOf(leadOf(o).title).sort().join("+") === parties && (leadOf(o).publishedAt?.getTime() ?? 0) < t)
        .map(leadOf)
      if (earlier.length) out.set(g, earlier)
    }
  }
  return out
}
