// Reads the result sentence of one item in a Bürgerschaft "vorläufiges Beschlussprotokoll".
// Pure and rule-based: the protocol uses a small set of fixed phrasings. Anything outside them is
// marked as not understood and shown as the original sentence; nothing is guessed.

export type Faction = "spd" | "gruene" | "cdu" | "linke" | "afd" | "fdp" | "fraktionslos"

export type OutcomeKind =
  | "angenommen"
  | "abgelehnt"
  | "ueberwiesen"
  | "kenntnis"
  | "nicht_behandelt"
  | "debattiert"
  | "gewaehlt"
  | "nicht_gewaehlt"
  | "erledigt"
  | "zurueckgenommen"
  | "besprechung"
  | "entlastet"

/** A faction, or a single member the protocol names ("abg:Risch"). */
export type Voter = Faction | `abg:${string}`

export type Outcome = {
  kind: OutcomeKind | null
  unanimous: boolean
  /** For / against the paper itself (for a rejection the protocol's lists are swapped). Never inferred from seats. */
  yes: Voter[]
  no: Voter[]
  abstain: Voter[]
  /** Committee(s) after "überwiesen an", as written. */
  committee?: string
  rollCall: boolean
  amended: boolean
  /** False when the sentence had parts the rules don't know: the app shows the original instead. */
  understood: boolean
}

const FACTION_WORDS: [RegExp, Faction][] = [
  [/^spd(-fraktion)?$/i, "spd"],
  [/^(die\s+)?(grünen?|gruenen?)(\s+fraktion)?$/i, "gruene"],
  [/^cdu(-fraktion)?$/i, "cdu"],
  [/^(die\s+|der\s+)?(linken?|fraktion die linke)$/i, "linke"],
  [/^afd(-fraktion)?$/i, "afd"],
  [/^fdp(-fraktion)?$/i, "fdp"],
  [/^(der\s+)?fraktionslosen?\s+abgeordneten?$/i, "fraktionslos"],
]

/** Joins PDF line breaks: "Haushalts-\nausschuss" → "Haushaltsausschuss", other breaks → space. */
export function clean(raw: string): string {
  return raw
    .replace(/(\p{Ll})-\s*\n\s*(\p{Ll})/gu, "$1$2")
    .replace(/\s+/g, " ")
    .trim()
}

/** "der SPD, GRÜNEN und Linken" → [spd, gruene, linke]; null if any part isn't a known faction. */
export function factionList(text: string): Voter[] | null {
  const parts = text
    .replace(/^(der|des|von)\s+/i, "")
    .split(/\s*,\s*|\s+und\s+|\s+sowie\s+/)
    .map((p) => p.trim().replace(/^(der|des|von)\s+/i, ""))
    .filter(Boolean)
  const out: Voter[] = []
  for (const p of parts) {
    const abg = p.match(/^(?:des|der)?\s*Abg\.\s+(.+)$/i)
    const f: Voter | undefined = abg ? `abg:${abg[1]!.trim()}` : FACTION_WORDS.find(([re]) => re.test(p))?.[1]
    if (!f) return null
    if (!out.includes(f)) out.push(f)
  }
  return out.length ? out : null
}

/** Whole-word match that also works for words starting with umlauts (\b is ASCII-only in JS). */
const word = (w: string) => new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "iu")

const KIND_RULES: [RegExp, OutcomeKind][] = [
  [word("nicht behandelt"), "nicht_behandelt"],
  [word("nicht gewählt"), "nicht_gewaehlt"],
  [word("gewählt"), "gewaehlt"],
  [word("(überwiesen|überweisung)"), "ueberwiesen"],
  [word("zurückgenommen"), "zurueckgenommen"],
  [word("besprechung beantragt"), "besprechung"],
  [word("entlastung erteilt"), "entlastet"],
  [word("beschlossen"), "angenommen"],
  [word("angenommen"), "angenommen"],
  [word("abgelehnt"), "abgelehnt"],
  [word("kenntnis(nahme| genommen)"), "kenntnis"],
  [word("erledigt"), "erledigt"],
  [word("debattiert"), "debattiert"],
]

export function parseOutcome(raw: string): Outcome {
  const s = clean(raw)
  const out: Outcome = {
    kind: KIND_RULES.find(([re]) => re.test(s))?.[1] ?? null,
    unanimous: word("einstimmig").test(s),
    yes: [],
    no: [],
    abstain: [],
    rollCall: /namentliche[rn]? abstimmung/i.test(s),
    amended: /mit änderungen/i.test(s),
    understood: true,
  }
  // Everything after "überwiesen an", as written: one or more committees, "(f.)" = lead committee.
  const committee = s.match(/überwiesen an (?:den |die |das )?(.+?)\s*$/iu)
  if (out.kind === "ueberwiesen" && committee) out.committee = committee[1]!.trim()

  // Each list ends at the next marker; a list that contains anything but faction names isn't understood.
  const STOP = "(?= gegen die stimme| bei enthaltung| mit den stimmen| angenommen| abgelehnt| in namentlicher| dem | beschlossen|$|[;(])"
  const grab = (head: string): Voter[] | undefined => {
    const m = s.match(new RegExp(`${head}\\s+(.+?)${STOP}`, "i"))
    if (!m) return undefined
    const list = factionList(m[1]!)
    if (!list) out.understood = false
    return list ?? []
  }
  out.yes = grab("mit den stimmen (?:der|des|von)") ?? []
  out.no = grab("gegen die stimmen? (?:der|des|von)") ?? []
  out.abstain = grab("bei enthaltung (?:der|des|von)") ?? []
  // "mit den Stimmen der X gegen die Stimmen der Y abgelehnt": X carried the rejection, so X voted
  // against the motion. yes/no always mean for/against the paper itself.
  if (out.kind === "abgelehnt") [out.yes, out.no] = [out.no, out.yes]

  if (!out.kind) out.understood = false
  // Members named outside the vote lists (or anything else we don't model): keep the sentence, don't half-read it.
  const named = [...out.yes, ...out.no, ...out.abstain].filter((v) => v.startsWith("abg:")).length
  const mentioned = (s.match(/(?<!\p{L})abg\./giu) ?? []).length
  if (mentioned > named) out.understood = false
  const all = [...out.yes, ...out.no, ...out.abstain]
  if (new Set(all).size !== all.length) out.understood = false
  if (out.unanimous && out.no.length) out.understood = false
  if (/mehrheitlich/i.test(s) && !out.yes.length && !out.no.length) out.understood = false
  return out
}
