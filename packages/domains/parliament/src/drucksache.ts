// A Bürgerschaft paper (Drucksache) from ParlDok: what it asks for. The protocol only has the title;
// the "Petitum" at the end of the paper is what was actually voted on, point by point.
import { extractText, getDocumentProxy } from "unpdf"

export type Point = { label: string; text: string }

export type PaperText = {
  /** "Antrag", "Mitteilung des Senats an die Bürgerschaft", … as printed under the header. */
  kind: string | null
  /** ISO date printed in the header. */
  date: string | null
  /** Factions named as submitters ("(SPD) und Fraktion"). */
  factions: string[]
  /** Text before the Petitum, for the summary. */
  reasons: string
  /** The Petitum as written, from "möge beschließen" to the end. */
  petitum: string | null
  points: Point[]
}

export const PARLDOK = "https://www.buergerschaft-hh.de/parldok/dokument"

/** "23/5967" → the paper's ParlDok address (the same address the protocols link to). */
export function parldokUrl(drs: string): string {
  const [term, num] = drs.split("/")
  return `${PARLDOK}/${term}/art/Drucksache/num/${num}`
}

/** Joins words broken at a line end ("Bau-\narbeiten" → "Bauarbeiten"), keeps real hyphens ("Kinder- und"). */
export function unwrap(text: string): string {
  return text
    .replace(/(\p{Ll})-\n(?!(und|oder|bis|sowie) )(\p{Ll})/gu, "$1$3")
    .replace(/[ \t]+\n/g, "\n")
}

const FACTION_TAG: [RegExp, string][] = [
  [/\(SPD\)/, "spd"],
  [/\(GRÜNE\)/, "gruene"],
  [/\(CDU\)/, "cdu"],
  [/\((DIE )?LINKE\)/i, "linke"],
  [/\(AfD\)/, "afd"],
  [/\(FDP\)/, "fdp"],
]

export function readPaperText(raw: string): PaperText {
  const text = unwrap(raw)
  const head = text.slice(0, 1500)
  const date = head.match(/Wahlperiode\s+(\d{2})\.(\d{2})\.(\d{2})\b/)
  const kind = head.match(/Wahlperiode[^\n]*\n([^\n]+)\n/)?.[1]?.trim() ?? null
  const submitters = head.split(/Betr\.:/)[0] ?? ""
  const factions = FACTION_TAG.filter(([re]) => re.test(submitters)).map(([, f]) => f)

  // The Petitum starts at the last "… beschließen:" (Anträge) or a "Petitum" heading (Senatsanträge,
  // often numbered: "5. Petitum"). Senatsanträge without either end with "Der Senat beantragt, die
  // Bürgerschaft wolle … beschließen." — then that sentence and what follows is the Petitum.
  // "möge beschließen:", also with words between ("möge daher beschließen:", "möge Folgendes beschließen:").
  const marks = [...text.matchAll(/(möge|wolle)\s+(?:die Bürgerschaft\s+)?(?:[\p{L}]+\s+){0,3}?beschließen\s*:|^\s*(?:[IVX\d]+\.\s*)?Petitum\b.*$/gimu)]
  let last: { index: number; length: number } | undefined = marks.length ? { index: marks[marks.length - 1]!.index!, length: marks[marks.length - 1]![0].length } : undefined
  if (!last) {
    // Without a marker: the sentence that asks the Bürgerschaft to decide, or the request to the Senate itself.
    const req = [
      ...text.matchAll(/Der Senat beantragt,?\s+(?:die Bürgerschaft|der Bürgerschaft)/g),
      ...text.matchAll(/Die Bürgerschaft wird gebeten/g),
      ...text.matchAll(/Der Senat wird ersucht/g),
    ].sort((a, b) => a.index! - b.index!).pop()
    if (req) last = { index: req.index!, length: 0 }
  }
  const petitum = last ? withoutAnnex(text.slice(last.index + last.length)).trim() || null : null
  const betr = text.indexOf("Betr.:")
  const reasons = (last ? text.slice(betr >= 0 && betr < last.index ? betr : 0, last.index) : text).trim()
  return {
    kind,
    date: date ? `20${date[3]}-${date[2]}-${date[1]}` : null,
    factions,
    reasons,
    petitum,
    points: petitum ? pointsOf(petitum) : [],
  }
}

/**
 * Where the attachments start, on a line of their own: "Anlage", "Anlage 1:", "Anlage: Beteiligungsbericht 2025",
 * "12. Anlagen", "Anlage zu Drs. 23/5800", or the print credit "Gestaltung und Layout: …" that precedes them.
 * Inline mentions ("(Anlage 1)", "aus der Anlage ersichtliche Gesetz") don't count.
 */
export const ANNEX = /^[ \t]*(?:(?:\d{1,2}\.[ \t]*)?Anlagen?(?:[ \t]+\d+)?[ \t]*(?::.*)?|Anlage zu Drs\..*|Gestaltung und Layout:.*)$/m

/**
 * A Senate paper's Petitum is followed by its attachments (a whole annual report, a valuation): they are
 * not what was voted on. The Petitum ends where they start.
 */
export function withoutAnnex(petitum: string): string {
  const m = ANNEX.exec(petitum)
  return m ? petitum.slice(0, m.index) : petitum
}

/** "1. …\na. …\nb. …\n2. …" → [{1a}, {1b}, {2}]; a number with sub-points keeps its lead-in on each. */
export function pointsOf(petitum: string): Point[] {
  const out: Point[] = []
  let num: string | null = null
  let lead = ""
  let cur: Point | null = null
  for (const line of petitum.split("\n")) {
    const n = line.match(/^\s*(\d{1,2})\.\s+(.*)$/)
    const l = line.match(/^\s*([a-z])[.)]\s+(.*)$/)
    if (n) {
      num = n[1]!
      lead = n[2]!
      cur = { label: num, text: n[2]! }
      out.push(cur)
    } else if (l && num) {
      // The number was only a lead-in for its letters: drop it as a point of its own.
      if (cur && cur.label === num) out.pop()
      cur = { label: `${num}${l[1]}`, text: `${lead} ${l[2]}` }
      out.push(cur)
    } else if (cur) {
      cur.text += ` ${line.trim()}`
      if (cur.label === num) lead = cur.text
    }
  }
  return out.map((p) => ({ label: p.label, text: p.text.replace(/\s+/g, " ").trim() }))
}

/** Text per page, for the in-app reader (it opens a programme at its page and the minutes at their item). */
export async function pdfPages(pdf: Uint8Array): Promise<string[]> {
  const doc = await getDocumentProxy(pdf)
  const { text } = await extractText(doc, { mergePages: false })
  return text
}

export async function pdfText(pdf: Uint8Array): Promise<string> {
  const doc = await getDocumentProxy(pdf)
  const { text } = await extractText(doc, { mergePages: true })
  return text
}
