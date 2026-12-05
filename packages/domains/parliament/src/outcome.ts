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

export type Outcome = {
  kind: OutcomeKind | null
  unanimous: boolean
  /** Factions as the protocol names them; empty when it doesn't. Never inferred from seats. */
  yes: Faction[]
  no: Faction[]
  abstain: Faction[]
  /** "überwiesen an den Haushaltsausschuss" → "Haushaltsausschuss" */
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
export function factionList(text: string): Faction[] | null {
  const parts = text
    .replace(/^(der|des|von)\s+/i, "")
    .split(/\s*,\s*|\s+und\s+|\s+sowie\s+/)
    .map((p) => p.trim().replace(/^(der|des|von)\s+/i, ""))
    .filter(Boolean)
  const out: Faction[] = []
  for (const p of parts) {
    const f = FACTION_WORDS.find(([re]) => re.test(p))?.[1]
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
  const committee = s.match(/überwiesen an (?:den|die|das) ([\p{L}\s-]*?ausschuss(?: für [\p{L}\s,-]+?)?)(?=$|[.;,(]| und | sowie | federführend| mitberatend| angenommen| abgelehnt)/iu)
  if (out.kind === "ueberwiesen" && committee) out.committee = committee[1]!.trim()

  // Each list ends at the next marker; a list that contains anything but faction names isn't understood.
  const STOP = "(?= gegen die stimme| bei enthaltung| mit den stimmen| angenommen| abgelehnt| in namentlicher|$|[.;(])"
  const grab = (head: string): Faction[] | undefined => {
    const m = s.match(new RegExp(`${head}\\s+(.+?)${STOP}`, "i"))
    if (!m) return undefined
    const list = factionList(m[1]!)
    if (!list) out.understood = false
    return list ?? []
  }
  out.yes = grab("mit den stimmen (?:der|des|von)") ?? []
  out.no = grab("gegen die stimmen? (?:der|des|von)") ?? []
  out.abstain = grab("bei enthaltung (?:der|des|von)") ?? []

  if (!out.kind) out.understood = false
  // Individual members ("Abg. …") or anything else we don't model: keep the sentence, don't half-read it.
  if (/(?<!\p{L})abg\.|abgeordnete[rn]?(?!\p{L})/iu.test(s) && !/fraktionslose/i.test(s)) out.understood = false
  const all = [...out.yes, ...out.no, ...out.abstain]
  if (new Set(all).size !== all.length) out.understood = false
  if (out.unanimous && out.no.length) out.understood = false
  if (/mehrheitlich/i.test(s) && !out.yes.length && !out.no.length) out.understood = false
  return out
}
