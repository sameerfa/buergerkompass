// Bürgerschaft decisions as list items and sheets. Pure: rows in, ListItems out.
import {
  formatDate,
  forYouLabelOf,
  same,
  topicsOf,
  type DetailView,
  type ListItem,
  type Localized,
  type Ref,
  type Scope,
  type Step,
  type TimelineStep,
  type Vote,
  type VotePart,
} from "@workspace/shared-kernel"

import { parldokUrl } from "./drucksache"
import { scopeFor } from "./places"

export type ResultIn = {
  protocolId: string
  session: number
  sittingOn: string | null
  title: string | null
  submitter: string | null
  part: string | null
  kind: string | null
  unanimous: boolean
  yes: string[]
  no: string[]
  abstain: string[]
  committee: string | null
  report: string | null
  understood: boolean
  raw: string
}

export type PaperIn = {
  kind: string | null
  date: string | null
  factions: string[]
  short: Localized | null
  about: Localized | null
  forYou: Localized | null
  next: Localized | null
  parts: { label: string; text: Localized }[]
  places: string[]
  reviewed: boolean
  /** What was voted on; decides whether an adopted motion is a request to the Senate or a law. */
  petitum?: string | null
} | null

export type DecisionIn = { drucksache: string; rows: ResultIn[]; paper: PaperIn; reports: { drucksache: string; sittingOn: string | null }[] }

/** Factions of the current Bürgerschaft, in seat order (the order used everywhere in the app). */
export const FACTIONS: { key: string; name: string }[] = [
  { key: "spd", name: "SPD" },
  { key: "cdu", name: "CDU" },
  { key: "gruene", name: "GRÜNE" },
  { key: "linke", name: "Linke" },
  { key: "afd", name: "AfD" },
]

const WORD: Record<Vote, Localized> = {
  y: { de: "dafür", en: "for" },
  n: { de: "dagegen", en: "against" },
  a: { de: "enthalten", en: "abstained" },
}

/** How one faction voted on one result; null when the protocol doesn't say (e.g. a referral). */
export function voteOf(r: ResultIn, faction: string): Vote | null {
  if (r.yes.includes(faction)) return "y"
  if (r.no.includes(faction)) return "n"
  if (r.abstain.includes(faction)) return "a"
  if (r.unanimous) return "y"
  return null
}

/** Submitting factions from the protocol line ("Antrag der SPD- und GRÜNEN Fraktion") or the paper. */
export function ownersOf(submitter: string | null, paperFactions: string[] = []): string[] {
  if (paperFactions.length) return paperFactions
  if (!submitter || !/antrag der|antrag von/i.test(submitter)) return []
  const s = submitter
  return FACTIONS.filter((f) =>
    f.key === "gruene" ? /GRÜNE/i.test(s) : f.key === "linke" ? /Linke/i.test(s) : new RegExp(`\\b${f.name}\\b`).test(s)
  ).map((f) => f.key)
}

const RESULT: Record<string, Localized> = {
  angenommen: { de: "Angenommen", en: "Adopted" },
  abgelehnt: { de: "Abgelehnt", en: "Rejected" },
  ueberwiesen: { de: "Im Ausschuss", en: "In committee" },
}

/**
 * The badge, from the data alone (never AI): what the decision is, in words a resident understands.
 * An adopted "Der Senat wird ersucht" is a request, not a law; a law says so in its title.
 */
export function badgeOf(result: "angenommen" | "abgelehnt" | "ueberwiesen", title: string, petitum?: string | null): Localized {
  if (result === "abgelehnt") return { de: "Abgelehnt", en: "Rejected" }
  if (result === "ueberwiesen") return { de: "Im Ausschuss", en: "In committee" }
  if (/^Änderungsantrag/i.test(title)) return { de: "Änderung beschlossen", en: "Amendment adopted" }
  if (/^(?:[\p{L}-]+\s)?Gesetz\b/u.test(title)) return { de: "Gesetz beschlossen", en: "Law passed" }
  if (/senat wird ersucht|ersucht den senat/i.test(petitum ?? "")) return { de: "Beschlossen: Bitte an den Senat", en: "Adopted: a request to the Senate" }
  return { de: "Beschlossen", en: "Adopted" }
}

function names(keys: string[]): string {
  const list = keys.map((k) => FACTIONS.find((f) => f.key === k)?.name ?? k)
  return list.length > 1 ? `${list.slice(0, -1).join(", ")} und ${list[list.length - 1]}` : (list[0] ?? "")
}

function byLine(owners: string[], submitter: string | null, paperKind: string | null): Localized | null {
  if (owners.length) return { de: `Antrag von ${names(owners)}`, en: `Motion by ${names(owners).replace(" und ", " and ")}` }
  if (/senat/i.test(submitter ?? "") || /senat/i.test(paperKind ?? "")) return { de: "Vorlage des Senats", en: "Proposal by the Senate" }
  return null
}

/** The rows of the latest sitting that decided or referred this paper. */
function latestRows(rows: ResultIn[]): ResultIn[] {
  const top = Math.max(...rows.map((r) => r.session))
  return rows.filter((r) => r.session === top)
}

export function stepOf(rows: ResultIn[]): Step {
  const last = latestRows(rows)
  return last.some((r) => r.kind === "angenommen" || r.kind === "abgelehnt") ? "entschieden" : "beratung"
}

/** The overall result of the latest sitting: adopted if any part was adopted. */
function resultOf(rows: ResultIn[]): "angenommen" | "abgelehnt" | "ueberwiesen" {
  const last = latestRows(rows)
  if (last.some((r) => r.kind === "angenommen")) return "angenommen"
  if (last.some((r) => r.kind === "abgelehnt")) return "abgelehnt"
  return "ueberwiesen"
}

export function voteBlock(d: DecisionIn, owners: string[]): DetailView["votes"] {
  const voted = latestRows(d.rows).filter((r) => r.kind === "angenommen" || r.kind === "abgelehnt")
  if (!voted.length) return undefined
  const plain = (label: string | null) => (label ? d.paper?.parts.find((p) => p.label === label)?.text : undefined)
  const each: VotePart[] = voted.map((r) => ({
    // Never the protocol's "Ziffer 1c": plain words from the paper, or nothing.
    label: voted.length > 1 ? plain(r.part) : undefined,
    result: r.unanimous
      ? { de: `${RESULT[r.kind!]!.de}, einstimmig`, en: `${RESULT[r.kind!]!.en}, unanimously` }
      : RESULT[r.kind!]!,
    votes: FACTIONS.map((f) => ({ name: f.name, vote: r.understood ? voteOf(r, f.key) : null })),
  }))
  // Parts with the same result and the same votes are one line ("Teil A und Teil B").
  const parts: VotePart[] = []
  for (const p of each) {
    const twin = parts.find((q) => q.result.de === p.result.de && JSON.stringify(q.votes) === JSON.stringify(p.votes))
    if (!twin) parts.push({ ...p })
    else if (twin.label && p.label) twin.label = { de: `${twin.label.de} und ${p.label.de}`, en: `${twin.label.en} and ${p.label.en}` }
    else twin.label = undefined
  }
  if (parts.length === 1) parts[0]!.label = undefined
  const members = [...new Set(voted.flatMap((r) => [...r.yes, ...r.no, ...r.abstain].filter((v) => v.startsWith("abg:"))))]
    .map((m) => {
      const r = voted.find((x) => [...x.yes, ...x.no, ...x.abstain].includes(m))!
      const v = r.yes.includes(m) ? "y" : r.no.includes(m) ? "n" : "a"
      return `Abg. ${m.slice(4)}: ${WORD[v].de}`
    })
  const result = RESULT[resultOf(d.rows)]!
  const by = byLine(owners, voted[0]!.submitter, d.paper?.kind ?? null)
  const split = parts.length > 1
  return {
    result: {
      de: [result.de, split ? "in Teilen abgestimmt" : null, by?.de].filter(Boolean).join(" · "),
      en: [result.en, split ? "voted on in parts" : null, by?.en].filter(Boolean).join(" · "),
    },
    parts,
    members: members.length ? same(members.join(" · ")) : undefined,
  }
}

/**
 * The minutes that record a step: "protocol:" + the PDF's URL + "|" + the Drucksache, so the reader opens at that item.
 * The server only opens protocol URLs it has stored.
 */
const protocolRef = (id: string | null | undefined, drs: string): Ref | undefined => (id ? { domain: "parliament", id: `protocol:${id}|${drs}` } : undefined)

function timeline(d: DecisionIn, result: string, owners: string[], date: string | null): TimelineStep[] {
  const steps: TimelineStep[] = []
  const by = byLine(owners, d.rows[0]?.submitter ?? null, d.paper?.kind ?? null)
  const filed = d.paper?.date ?? d.rows.map((r) => r.sittingOn).filter(Boolean).sort()[0] ?? null
  steps.push({ label: { de: "Eingebracht", en: "Filed" }, text: filed ? { de: [by?.de, formatDate(filed).de].filter(Boolean).join(" · "), en: [by?.en, formatDate(filed).en].filter(Boolean).join(" · ") } : by ?? undefined, state: "done", source: { domain: "parliament", id: d.drucksache } })
  const ref = d.rows.find((r) => r.kind === "ueberwiesen")
  if (ref) {
    const text = { de: `Überwiesen an den ${ref.committee ?? "Ausschuss"}${ref.sittingOn ? ` · ${formatDate(ref.sittingOn).de}` : ""}`, en: `Sent to committee${ref.sittingOn ? ` · ${formatDate(ref.sittingOn).en}` : ""}` }
    steps.push({ label: { de: "Im Ausschuss", en: "In committee" }, text, state: result === "ueberwiesen" ? "now" : "done", source: protocolRef(ref.protocolId, d.drucksache) })
  }
  if (result !== "ueberwiesen") {
    steps.push({ label: { de: "Entschieden", en: "Decided" }, text: { de: `${RESULT[result]!.de}${date ? ` · ${formatDate(date).de}` : ""}`, en: `${RESULT[result]!.en}${date ? ` · ${formatDate(date).en}` : ""}` }, state: result === "angenommen" ? "done" : "now", source: protocolRef(latestRows(d.rows)[0]?.protocolId, d.drucksache) })
  }
  if (result === "angenommen") {
    const rep = d.reports.filter((r) => r.sittingOn).sort((a, b) => b.sittingOn!.localeCompare(a.sittingOn!))[0]
    steps.push(
      rep
        ? { label: { de: "Der Senat hat berichtet", en: "The Senate has reported" }, text: { de: `${formatDate(rep.sittingOn!).de} · Drucksache ${rep.drucksache}`, en: `${formatDate(rep.sittingOn!).en} · paper ${rep.drucksache}` }, state: "now", source: { domain: "parliament", id: rep.drucksache } }
        : { label: { de: "Umsetzung durch den Senat", en: "Carried out by the Senate" }, text: { de: "Der Senat berichtet der Bürgerschaft, was er getan hat.", en: "The Senate reports back to the Bürgerschaft." }, state: "now" }
    )
  }
  // Exactly one "now": the latest thing that happened.
  const nowAt = steps.map((s) => s.state).lastIndexOf("now")
  return steps.map((s, i) => (i < nowAt && s.state === "now" ? { ...s, state: "done" } : s))
}

export function toDecisionItem(d: DecisionIn, me: { bezirk: string | null; stadtteil: string | null }): ListItem {
  const last = latestRows(d.rows)
  const date = last[0]?.sittingOn ?? null
  const result = resultOf(d.rows)
  const step = stepOf(d.rows)
  const title = d.rows.find((r) => r.title)?.title ?? `Drucksache ${d.drucksache}`
  const owners = ownersOf(d.rows.find((r) => r.submitter)?.submitter ?? null, d.paper?.factions ?? [])
  const p = d.paper
  const places = p?.places ?? []
  const scope: Scope = scopeFor(places, me)
  const url = parldokUrl(d.drucksache)
  const reported = result === "angenommen" && d.reports.length > 0
  const badge = badgeOf(result, title, p?.petitum)
  const forYou = result === "abgelehnt" ? undefined : (p?.forYou ?? undefined)
  const view: DetailView = {
    ref: { domain: "parliament", id: d.drucksache },
    kind: { de: `Bürgerschaft${places.length ? ` · ${places.slice(0, 2).join(", ")}` : " · ganz Hamburg"}`, en: `State parliament${places.length ? ` · ${places.slice(0, 2).join(", ")}` : " · all Hamburg"}` },
    title: p?.short?.de ?? title,
    topics: topicsOf(p?.short?.de, title, p?.about?.de),
    status: { label: badge, tone: "neutral" },
    about: p?.about ?? undefined,
    forYou,
    forYouLabel: forYou ? forYouLabelOf(step) : undefined,
    votes: voteBlock(d, owners),
    next:
      result === "abgelehnt"
        ? { de: "Wegen dieses Antrags ändert sich nichts.", en: "Nothing changes because of this motion." }
        : result === "ueberwiesen"
          ? { de: "Der Ausschuss berät darüber und gibt der Bürgerschaft eine Empfehlung. Dann stimmt sie ab.", en: "The committee discusses it and recommends a decision; then the Bürgerschaft votes." }
          : reported
            ? { de: "Der Senat hat der Bürgerschaft berichtet. Was umgesetzt wurde, steht in seinem Bericht.", en: "The Senate has reported back; its report says what was done." }
            : (p?.next ?? undefined),
    timeline: timeline(d, result, owners, date),
    facts: [
      { label: { de: "Drucksache", en: "Paper" }, value: same(d.drucksache) },
      { label: { de: "Offizieller Titel", en: "Official title" }, value: same(title) },
      ...(last[0] ? [{ label: { de: "Sitzung", en: "Sitting" }, value: same(`${last[0].session}. Sitzung${date ? `, ${formatDate(date).de}` : ""}`) }] : []),
    ],
    aiDraft: (Boolean(p?.about) && !p?.reviewed) || undefined,
    // "Wen kann ich dazu fragen?": the Bürgerschaft decided, so your own MPs are the people to ask.
    contacts: {
      decides: { who: { de: "Hamburgische Bürgerschaft", en: "Hamburg parliament" } },
      askMps: true,
      reference: [`Betrifft: Drucksache ${d.drucksache} der Hamburgischen Bürgerschaft`, p?.short?.de ?? title, `Stand: ${badge.de}${date ? ` (${formatDate(date).de})` : ""}`].join("\n"),
    },
    officialLink: { url, owner: "official", pdf: true },
    sources: [
      { url, fetchedAt: date ?? "" },
      ...[...new Set(last.map((r) => r.protocolId))].map((u) => ({ url: u, fetchedAt: date ?? "", licence: "Vorläufiges Beschlussprotokoll der Bürgerschaft" })),
    ],
  }
  return {
    id: `parliament:${d.drucksache}`,
    view,
    step,
    topics: view.topics,
    short: p?.short ?? same(title),
    sub: {
      de: ["Bürgerschaft", badge.de, date ? formatDate(date, "month").de : null].filter(Boolean).join(" · "),
      en: ["State parliament", badge.en, date ? formatDate(date, "month").en : null].filter(Boolean).join(" · "),
    },
    scope,
    date: date ?? undefined,
  }
}
