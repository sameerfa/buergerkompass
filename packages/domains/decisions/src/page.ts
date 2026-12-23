/**
 * Reads a paper's page on bv-hh.de: the full text (Sachverhalt, Petitum) and what the committees
 * recorded about it ("Aus den Sitzungen"). The RSS feed only carries the first lines, so a
 * statement's conclusion ("wird als verkehrssicher bewertet") is only on the page.
 */

import { directionOf, resolvesToReject } from "./direction"
import { trackOf } from "./kinds"
import { outcomeKind, type Outcome } from "./outcomes"

const ENTITIES: Record<string, string> = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", shy: "", ndash: "–", mdash: "—", bdquo: "„", ldquo: "“", rdquo: "”", hellip: "…", auml: "ä", ouml: "ö", uuml: "ü", Auml: "Ä", Ouml: "Ö", Uuml: "Ü", szlig: "ß", euro: "€", sect: "§" }

function decode(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : all
    }
    return ENTITIES[e] ?? all
  })
}

/** HTML to plain text: one line per paragraph, list item or table row; footnote links dropped. */
export function htmlToText(html: string): string {
  return decode(
    html
      .replace(/<(script|style|svg)[\s\S]*?<\/\1>/gi, "")
      .replace(/<sup[\s\S]*?<\/sup>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "\n– ")
      .replace(/<\/(p|div|li|tr|h\d|ol|ul|table)>/gi, "\n")
      .replace(/<[^>]+>/g, "")
  )
    .split("\n")
    .map((l) => l.replace(/[ \t ]+/g, " ").trim())
    .filter((l) => l && !/^https?:\/\/\S+$/.test(l))
    .join("\n")
}

/** The cards of the page by heading ("Sachverhalt" → its HTML). */
function cards(html: string): Map<string, string> {
  const out = new Map<string, string>()
  const re = /<div[^>]*class="[^"]*card-header[^"]*"[^>]*>([\s\S]*?)<\/div>/gi
  const heads = [...html.matchAll(re)]
  heads.forEach((m, i) => {
    const name = htmlToText(m[1]!).replace(/\s*Beta$/, "").trim()
    const end = heads[i + 1]?.index ?? html.length
    out.set(name, html.slice(m.index! + m[0].length, end))
  })
  return out
}

export type PaperPage = {
  /** Sachverhalt and Petitum as plain text. */
  text: string
  /** The paper's own summary in plain language, word for word, when it has one. */
  plain: string | null
  /** What committees recorded, newest first: "28.09.2026 · Regionalausschuss …: Die Vorlage … wird zur Kenntnis genommen." */
  sessions: string[]
  /** The result per meeting ("geändert beschlossen"), newest first as on the page. */
  outcomes: Outcome[]
}

const PLAIN_HEAD = /^(?:Zusammenfassung in Einfacher Sprache|Der Antrag in Kürze und einfacher Sprache|In Einfacher Sprache|In Leichter Sprache)\s*:?\s*$/i

/** The plain-language box: from its heading to the first long paragraph or the next "Sachverhalt:". */
export function plainOf(text: string): string | null {
  const lines = text.split("\n")
  const i = lines.findIndex((l) => PLAIN_HEAD.test(l))
  if (i < 0) return null
  const out: string[] = []
  for (const l of lines.slice(i + 1)) {
    if (/^Sachverhalt\s*:?$/i.test(l) || l.length > 320) break
    out.push(l)
  }
  return out.length ? out.join("\n") : null
}

/**
 * "Beratungsreihenfolge": per meeting a date, the TOP and the committee; the result is only in the title of the
 * icon next to the TOP (a link, or a span for meetings without minutes). Meetings without a known result are left out.
 */
export function outcomesOf(card: string): Outcome[] {
  const out: Outcome[] = []
  const dates = [...card.matchAll(/>\s*(\d{2})\.(\d{2})\.(\d{4})\s*</g)]
  dates.forEach((m, i) => {
    const row = card.slice(m.index! + m[0].length - 1, dates[i + 1]?.index ?? card.length)
    const titles = [...row.matchAll(/\stitle="([^"]*)"/g)].map((t) => decode(t[1]!).replace(/\s+/g, " ").trim())
    const decision = titles.find((t) => outcomeKind(t))
    // The committee is the last link of the row (the ones before lead to the minutes).
    const body = [...row.matchAll(/<a[^>]*>([\s\S]*?)<\/a>/g)].map((a) => htmlToText(a[1]!).replace(/\n/g, " ")).filter(Boolean).at(-1)
    if (decision && body) out.push({ date: `${m[3]}-${m[2]}-${m[1]}`, body, decision })
  })
  return out
}

/** `kind` is the paper's type: on a recommendation the results also need to say which way it pointed. */
export function readPage(html: string, kind: string | null = null): PaperPage {
  const c = cards(html)
  const sach = htmlToText(c.get("Sachverhalt") ?? "")
  const petitum = htmlToText(c.get("Petitum/Beschluss") ?? "")
  const text = [sach, petitum ? `Petitum/Beschluss:\n${petitum}` : ""].filter(Boolean).join("\n\n")
  const sessions: string[] = []
  const s = c.get("Aus den Sitzungen")
  if (s) {
    const lines = htmlToText(s).split("\n").filter((l) => l !== "Beratung" && !/^Aus den öffentlichen Protokollen/.test(l) && !/^zusammen und geben/.test(l))
    let cur: string | null = null
    for (const l of lines) {
      const m = l.match(/^(\d{2}\.\d{2}\.\d{4}) · (.+?)(?: · TOP .*)?$/)
      if (m) {
        if (cur) sessions.push(cur)
        cur = `${m[1]} · ${m[2]}:`
      } else if (cur) cur += ` ${l}`
    }
    if (cur) sessions.push(cur)
  }
  let outcomes = outcomesOf(c.get("Beratungsreihenfolge") ?? "")
  const t = trackOf(kind)
  if (t === "empfehlung" || t === "vorlage") {
    const on = directionOf(sach, petitum)
    const literal = resolvesToReject(sach, petitum)
    if (on !== "for") outcomes = outcomes.map((o) => ({ ...o, on: literal && outcomeKind(o.decision) === "rejected" ? "unclear" : on }))
  }
  return { text, plain: plainOf(sach), sessions, outcomes }
}
