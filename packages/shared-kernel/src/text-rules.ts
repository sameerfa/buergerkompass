// Shared rules for text read from official PDFs and pages (Regel-Bibliothek, quellen-uebersicht.md §F).
// Each rule here was learned from a real source; the cases live in tests/text-rules.test.ts.
// Every reader (Bürgerschaft handbook, Drucksachen, Amtlicher Anzeiger, UVP notices …) uses these, so a
// problem solved once stays solved for the next source.

/**
 * PDF text gives some accents as a separate mark before the letter ("Dworzy´nski"): put them back on the
 * letter ("Dworzyński"). Also joins combining marks ("Fläche" → "Fläche"). (Handbook, Feb 2026.)
 */
const SPACING: Record<string, string> = { "´": "́", "`": "̀", "¨": "̈", "ˇ": "̌", "˜": "̃", "¸": "̧", "˛": "̨", "˝": "̋", "˚": "̊" }
export function fixAccents(s: string): string {
  return s.replace(/([´`¨ˇ˜¸˛˝˚])(\p{L})/gu, (_, mark: string, letter: string) => letter + SPACING[mark]!).normalize("NFC")
}

/**
 * Running text with line breaks from the PDF → one line of prose.
 * "Bezirksversamm-" + "lung" → "Bezirksversammlung" (hyphen at a line end before a small letter is a word break);
 * "Bebauungsplan-" + "Entwurf" keeps its hyphen (a compound). (Amtlicher Anzeiger, Nov 2026.)
 */
export function joinLines(text: string): string {
  return fixAccents(text)
    .replace(/\r/g, "")
    .replace(/(\p{L})-\s*\n\s*(?=\p{Ll})/gu, "$1")
    .replace(/(\p{L})-\s*\n\s*(?=\p{Lu})/gu, "$1-")
    .replace(/\s*\n\s*/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim()
}

/** For comparing names across sources: "Lohbrügge 94", "Lohbruegge94", "Bebauungsplan Lohbrügge 94" → "lohbruegge94". */
export function foldGerman(s: string): string {
  return s
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
}

export function planKey(s: string): string {
  return foldGerman(s.replace(/„[^“]*“|"[^"]*"/g, ""))
    .replace(/bebauungsplan(?:s|es)?(?:-?entwurfs?)?/g, "")
    .replace(/[^\p{L}\d]/gu, "")
}

export const MONTHS = ["januar", "februar", "märz", "april", "mai", "juni", "juli", "august", "september", "oktober", "november", "dezember"] as const

/** "3. Dezember 2026", "9 November 2026" (the Anzeiger PDFs often lose the dot), "03.12.2026". */
const DATE = `(\\d{1,2})\\.?\\s*(?:(${MONTHS.join("|")}|maerz)\\s+|(\\d{1,2})\\.)\\s*(\\d{4})`

function isoOf(m: RegExpMatchArray, at = 1): string | null {
  const d = Number(m[at])
  const word = m[at + 1]?.toLowerCase()
  const mon = word ? (word === "maerz" ? 3 : MONTHS.indexOf(word as (typeof MONTHS)[number]) + 1) : Number(m[at + 2])
  const y = Number(m[at + 3])
  if (!(d >= 1 && d <= 31 && mon >= 1 && mon <= 12 && y >= 1990 && y <= 2100)) return null
  return `${y}-${String(mon).padStart(2, "0")}-${String(d).padStart(2, "0")}`
}

/** All dates in a text, in order. */
export function germanDates(text: string): { iso: string; index: number }[] {
  const out: { iso: string; index: number }[] = []
  for (const m of joinLines(text).matchAll(new RegExp(DATE, "gi"))) {
    const iso = isoOf(m)
    if (iso) out.push({ iso, index: m.index! })
  }
  return out
}

/**
 * "in der Zeit vom 23. November 2026 bis ein-/schließlich 22. Dezember 2026", "vom 1. September 2026 bis
 * zum 30. September 2026" → both dates. All such ranges, in order.
 */
export function dateRanges(text: string): { from: string; to: string }[] {
  const re = new RegExp(`vom\\s+${DATE}\\s+bis\\s+(?:zum\\s+|einschließlich\\s+|zum\\s+einschließlich\\s+)?${DATE}`, "gi")
  const out: { from: string; to: string }[] = []
  for (const m of joinLines(text).matchAll(re)) {
    const from = isoOf(m, 1)
    const to = isoOf(m, 5)
    if (from && to) out.push({ from, to })
  }
  return out
}

/** The first range in the text. */
export function dateRange(text: string): { from: string; to: string } | null {
  return dateRanges(text)[0] ?? null
}

/**
 * The current range: the one that ends last. A notice of a repeated participation names the earlier one
 * first ("Nach der ersten Beteiligung … vom 12. November 2024 bis …"). (Amtlicher Anzeiger 83/2026.)
 */
export function latestRange(text: string): { from: string; to: string } | null {
  return dateRanges(text).reduce<{ from: string; to: string } | null>((a, r) => (!a || r.to > a.to ? r : a), null)
}

/**
 * The date by which something can be done, after a keyword: "Einwendungen … können demnach bis zum
 * 14. Oktober 2026 schriftlich …" → "2026-10-14". Looks at most `window` characters after the keyword.
 */
export function deadlineAfter(text: string, keyword: RegExp, window = 400): string | null {
  const t = joinLines(text)
  for (const k of t.matchAll(new RegExp(keyword.source, keyword.flags.includes("g") ? keyword.flags : keyword.flags + "g"))) {
    const tail = t.slice(k.index!, k.index! + window)
    const m = tail.match(new RegExp(`bis\\s+(?:zum\\s+|einschließlich\\s+)?${DATE}`, "i"))
    if (m) {
      const iso = isoOf(m, 1)
      if (iso) return iso
    }
  }
  return null
}

/** "um 18.00 Uhr", "um 18 00 Uhr", "18:30 Uhr" → "18:00". */
export function timeOf(text: string): string | null {
  const m = joinLines(text).match(/(\d{1,2})[.: ](\d{2})\s*Uhr/)
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h <= 23 && min <= 59 ? `${String(h).padStart(2, "0")}:${m[2]}` : null
}
