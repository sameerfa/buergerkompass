// Turns a protocol PDF into result rows. The protocol is a table (TOP | Drucksache | Inhalt | Ergebnis),
// so text pieces keep their position and are sorted into columns; reading order alone mixes them.
// Column positions differ between protocols, so they are measured per document, not hard-coded.
import { getDocumentProxy } from "unpdf"

import { clean, parseOutcome, type Outcome } from "./outcome"

/** Bump when the reading rules change: every protocol is read again on the next run. */
export const PARSER_VERSION = 2

export type TextPiece = { page: number; x: number; y: number; w: number; str: string }

export type ResultRow = {
  top: string | null
  /** "23/6017": the paper this result is about. */
  drucksache: string | null
  title: string | null
  /** "Antrag der CDU-Fraktion", "Senatsantrag", "Große Anfrage der Fraktion Die Linke" */
  submitter: string | null
  /** When the result is the Bürgerschaft following a committee report: that report's Drucksache. */
  report: string | null
  /** "Ziffern 1a und b sowie 2", "Empf. zu Eing. 1463/26": which part was voted on, as written. */
  part: string | null
  /** A Senate report on an earlier request names that request's paper(s): "Ersuchen vom … – Drs. 23/2226". */
  answers: string[]
  /** Bracketed notes as written: "(in 1. und 2. Lesung)", "(auf Antrag der SPD, GRÜNEN und CDU)". */
  note: string | null
  /** The result sentence as written (without part label and notes). */
  raw: string
  page: number
  section: string | null
} & Omit<Outcome, "committee"> & { committee: string | null }

export async function extractPieces(pdf: Uint8Array): Promise<TextPiece[]> {
  const doc = await getDocumentProxy(pdf)
  const out: TextPiece[] = []
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p)
    const { items } = await page.getTextContent()
    for (const it of items) {
      if (!("str" in it) || !it.str.trim()) continue
      const [, , , , x, y] = it.transform as number[]
      out.push({ page: p, x: Math.round(x!), y: Math.round(y!), w: Math.round(it.width), str: it.str })
    }
  }
  return out
}

function mode(xs: number[]): number | null {
  const counts = new Map<number, number>()
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1)
  let best: number | null = null
  let n = 0
  for (const [x, c] of counts) if (c > n || (c === n && best !== null && x < best)) [best, n] = [x, c]
  return best
}

const RESULT_START = /^(mehrheitlich|einstimmig|Kenntnisnahme|überwiesen|angenommen|abgelehnt|debattiert|nicht (behandelt|gewählt)|gewählt)/
const CONTENT_START = /^(– (Antrag|Senatsantrag|Senatsmitteilung|Unterrichtung|Große Anfrage|Abg\.)|\(angemeldet|Bericht des)/

export type Columns = { top: number; drs: number; content: number; result: number }

/** Measures where the four columns start in this document. */
export function measureColumns(pieces: TextPiece[]): Columns {
  const result = mode(pieces.filter((p) => RESULT_START.test(p.str)).map((p) => p.x))
  const content = mode(pieces.filter((p) => CONTENT_START.test(p.str)).map((p) => p.x))
  if (result === null || content === null) throw new Error("table columns not found (layout changed?)")
  const nums = pieces.filter((p) => p.x < content - 3 && /^\d{1,5}$/.test(p.str.trim())).map((p) => p.x)
  // Two clusters left of the content: agenda number (TOP) and Drucksache. Split at the widest gap.
  const xs = [...new Set(nums)].sort((a, b) => a - b)
  let cut = xs.length ? xs[xs.length - 1]! : content - 40
  let gap = 0
  for (let i = 1; i < xs.length; i++) if (xs[i]! - xs[i - 1]! > gap) [gap, cut] = [xs[i]! - xs[i - 1]!, xs[i]!]
  const drs = mode(nums.filter((x) => x >= cut)) ?? cut
  const top = mode(nums.filter((x) => x < cut)) ?? 0
  return { top, drs, content, result }
}

type Col = "top" | "drs" | "content" | "result"
type Line = { page: number; y: number; col: Col; text: string; x: number }

function colOf(x: number, c: Columns): Col {
  if (x >= c.result - 10) return "result"
  if (x >= c.content - 5) return "content"
  if (x >= c.drs - 8) return "drs"
  return "top"
}

/** Groups pieces into lines per column, top to bottom, page by page. */
export function toLines(pieces: TextPiece[], c: Columns): Line[] {
  const map = new Map<string, TextPiece[]>()
  for (const p of pieces) {
    const col = colOf(p.x, c)
    // y within 2 pt counts as the same line
    const key = `${p.page}|${col}|${Math.round(p.y / 3)}`
    const list = map.get(key) ?? []
    list.push(p)
    map.set(key, list)
  }
  const lines: Line[] = []
  for (const [key, ps] of map) {
    const [page, col] = key.split("|")
    ps.sort((a, b) => a.x - b.x)
    let text = ""
    let end = -Infinity
    for (const p of ps) {
      text += p.x - end > 1.5 && text ? ` ${p.str}` : p.str
      end = p.x + p.w
    }
    lines.push({ page: Number(page), y: ps[0]!.y, col: col as Col, text: text.replace(/\s+/g, " ").trim(), x: ps[0]!.x })
  }
  return lines.sort((a, b) => a.page - b.page || b.y - a.y || a.x - b.x)
}

const SUBHEADING = /^(Große Anfragen?|Senatsanträge|Senatsmitteilungen|Unterrichtungen? durch die Präsidentin|Ausschussberichte|Anträge|Bericht der Härtefallkommission|Vorlagen? des Rechnungshofe?s|Ausschussberichte? gem\. .*)$/
const ROMAN = /^(I|II|III|IV|V|VI|VII|VIII|IX)\.\s*(.*)$/
/** Sections without votes: listed for information only. */
const SKIP_SECTION = /aktuelle stunde|nachrichtlich|zu beantwortende große anfragen/i
const SKIP_HEADING = /^Folgende /

type Item = { page: number; y: number; top: string[]; drs: string[]; content: Line[]; result: Line[]; section: string | null; order: Line[] }

/** Splits the table into agenda items. A new item starts where the Drucksache column has a number. */
export function toItems(lines: Line[]): Item[] {
  const items: Item[] = []
  let section: string | null = null
  let skip = false
  let cur: Item | null = null
  let pendingTop: Line[] = []
  const headerY = new Map<number, number>()
  // The first column header on a page; later headers (one per sub-table) are skipped like any other line.
  for (const l of lines) if (l.text === "Ergebnis" || l.text === "Inhalt") headerY.set(l.page, Math.max(headerY.get(l.page) ?? -Infinity, l.y))
  const numbered = new Set(lines.filter((l) => l.col === "drs" && /^\d{1,5}$/.test(l.text)).map((l) => `${l.page}|${Math.round(l.y / 3)}`))
  // A roman numeral sits in the TOP column, its words in the content column: read them together.
  const romanAt = new Set(lines.filter((l) => l.col === "top" && /^(I|II|III|IV|V|VI|VII|VIII|IX)\.$/.test(l.text)).map((l) => `${l.page}|${l.y}`))

  for (const l of lines) {
    const hy = headerY.get(l.page)
    if (hy === undefined || l.y >= hy) continue // page head, title block, column headers
    if (/^Nr\. der|^Nummer der|^Tages-|^ordnung|^Drucksache$|^Inhalt$|^Ergebnis$|^Inhalt Ergebnis$/.test(l.text)) continue
    const roman = l.text.match(ROMAN) ?? (romanAt.has(`${l.page}|${l.y}`) && l.col === "content" ? ["", "", l.text] : null)
    if (roman) {
      if (l.col === "top" && !roman[2]) continue // the numeral alone; its words follow on the same line
      section = roman[2]!.trim()
      skip = SKIP_SECTION.test(section)
      cur = null
      continue
    }
    if (SKIP_HEADING.test(l.text)) {
      skip = true
      cur = null
      continue
    }
    // A sub-table heading ("Anträge") stands alone; the same words next to a number are an item title.
    if (l.col === "content" && SUBHEADING.test(l.text) && !numbered.has(`${l.page}|${Math.round(l.y / 3)}`)) continue
    if (skip) continue

    if (l.col === "drs" && /^\d{1,5}$/.test(l.text)) {
      // The TOP number sits on the same line, left of it, so it was read just before.
      const top = pendingTop.filter((t) => t.page === l.page && Math.abs(t.y - l.y) <= 3).map((t) => t.text)
      cur = { page: l.page, y: l.y, top, drs: [l.text], content: [], result: [], section, order: [] }
      items.push(cur)
      pendingTop = []
      continue
    }
    if (l.col === "top") {
      // "noch" / "14" stacked: the second line comes after the item started.
      if (cur && cur.page === l.page && cur.top.length && cur.y - l.y < 20) cur.top.push(l.text)
      else pendingTop.push(l)
      continue
    }
    if (!cur) continue
    if (l.col === "drs") cur.drs.push(l.text)
    else if (l.col === "content") {
      cur.content.push(l)
      cur.order.push(l)
    } else {
      cur.result.push(l)
      cur.order.push(l)
    }
  }
  return items
}

/** Joins wrapped lines; keeps "Kinder- und" apart (a hyphen before "und" is not a word break). */
function joinLines(texts: string[]): string {
  return clean(texts.join("\n").replace(/-\n(?=(und|oder|bis|sowie) )/g, "- "))
}

const ENDS = /(angenommen|abgelehnt|Kenntnisnahme|debattiert|Zeitablaufs|zurückgenommen|beschlossen|erteilt|beantragt|Ersuchen an den Senat)\s*$/
const WAHL = /^(nicht )?gewählt:?$/

type Segment = { lines: Line[]; notes: string[] }

/** Splits an item's result column into single results. Bracketed lines are notes of the result before. */
export function toSegments(result: Line[], isWahl: boolean): Segment[] {
  if (isWahl) return result.length ? [{ lines: result, notes: [] }] : []
  const segs: Segment[] = []
  let cur: Segment = { lines: [], notes: [] }
  let note: string[] | null = null
  let closed = false
  const close = () => {
    if (cur.lines.length) segs.push(cur)
    cur = { lines: [], notes: [] }
    closed = false
  }
  for (const l of result) {
    if (note) {
      note.push(l.text)
      if (l.text.includes(")")) {
        ;(segs[segs.length - 1] ?? cur).notes.push(joinLines(note))
        note = null
      }
      continue
    }
    if (l.text.startsWith("(")) {
      // A note belongs to the result above; a referral ends with its "(auf Antrag …)".
      if (cur.lines.length) close()
      if (l.text.includes(")")) (segs[segs.length - 1] ?? cur).notes.push(l.text)
      else note = [l.text]
      continue
    }
    if (closed) close()
    cur.lines.push(l)
    if (ENDS.test(joinLines(cur.lines.map((x) => x.text)))) closed = true
  }
  close()
  return segs
}

function titleAndSubmitter(content: Line[]): { title: string | null; submitter: string | null; subs: { drs: string; title: string; at: Line }[] } {
  const subs: { drs: string; title: string; at: Line }[] = []
  const titleLines: string[] = []
  let submitter: string | null = null
  let inSub: { drs: string; lines: string[]; at: Line } | null = null
  for (const l of content) {
    const sub = l.text.match(/^(\d{2}\/\d{1,5})\s*:\s*(.*)$/)
    if (sub) {
      if (inSub) subs.push({ drs: inSub.drs, title: joinLines(inSub.lines), at: inSub.at })
      inSub = { drs: sub[1]!, lines: [sub[2]!], at: l }
      continue
    }
    const who = l.text.match(/^–\s*(.+?)\s*–$/)
    if (who) {
      if (inSub) {
        subs.push({ drs: inSub.drs, title: joinLines(inSub.lines), at: inSub.at })
        inSub = null
      } else submitter ??= who[1]!
      continue
    }
    if (/^\(angemeldet von|^\(Drucksache wurde|^\(der Abg/.test(l.text)) continue
    if (inSub) inSub.lines.push(l.text)
    else if (!submitter) titleLines.push(l.text)
  }
  if (inSub) subs.push({ drs: inSub.drs, title: joinLines(inSub.lines), at: inSub.at })
  const title = titleLines.length ? joinLines(titleLines).replace(/\s*über die Drucksachen?$/, "") : null
  return { title, submitter, subs }
}

/** "Ziffern 1 bis 3 und 5 bis 7: in namentlicher …" → part + sentence. Only labels that end in a colon. */
function splitPart(text: string): { part: string | null; sentence: string } {
  const parts: string[] = []
  let rest = text
  // Labels can nest: "Ziffer 1: Empf. zu Eing. 422/26: mehrheitlich …"
  for (;;) {
    const m = rest.match(/^((?:Ziffer|Ziffern|Punkt|Punkte|Empf\.|Für (?:OVG|VG))[^:]{0,120}):\s*(.*)$/)
    if (!m) break
    parts.push(m[1]!.trim())
    rest = m[2]!.trim()
  }
  return { part: parts.length ? parts.join(" · ") : null, sentence: rest }
}

/** Papers a Senate report answers: only when the title is about a Bürgerschaft request ("Ersuchen"). */
export function answersOf(title: string | null): string[] {
  if (!title || !/ersuchen/i.test(title)) return []
  return [...new Set([...title.matchAll(/(?:Drs\.|Drucksachen?)\s*(\d{2}\/\d{1,5})/g)].map((m) => m[1]!))]
}

export function readItems(items: Item[], term: number): ResultRow[] {
  const rows: ResultRow[] = []
  for (const it of items) {
    const drs = `${term}/${it.drs[0]}`
    const top = it.top.filter((t) => !/^Neuf\.$/.test(t)).join(" ").trim() || null
    const { title, submitter, subs } = titleAndSubmitter(it.content)
    const isWahl = /^wahl/i.test(it.section ?? "") || /^Wahl /.test(title ?? "")
    for (const seg of toSegments(it.result, isWahl)) {
      const text = joinLines(seg.lines.map((l) => l.text))
      const { part, sentence } = isWahl ? { part: null, sentence: text } : splitPart(text)
      // A committee report has one result for the report and one for each paper it covers, side by side.
      const first = seg.lines[0]!
      const idx = it.order.indexOf(first)
      const sub = [...subs].reverse().find((s) => it.order.indexOf(s.at) <= idx)
      const o = isWahl ? wahlOutcome(sentence) : parseOutcome(sentence)
      rows.push({
        top,
        drucksache: sub ? sub.drs : drs,
        title: sub ? sub.title : title,
        submitter: sub ? null : submitter,
        report: sub ? drs : null,
        answers: answersOf(sub ? sub.title : title),
        part,
        note: seg.notes.length ? seg.notes.join(" ") : null,
        raw: sentence,
        page: first.page,
        section: it.section,
        ...o,
        committee: o.committee ?? null,
      })
    }
  }
  return rows
}

function wahlOutcome(text: string): Outcome {
  const yes = /(^|[^t] )gewählt:|^gewählt/m.test(text.replace(/nicht gewählt/g, ""))
  const no = /nicht gewählt/.test(text)
  return {
    kind: yes ? "gewaehlt" : no ? "nicht_gewaehlt" : null,
    unanimous: false,
    yes: [],
    no: [],
    abstain: [],
    rollCall: false,
    amended: false,
    understood: yes || no,
  }
}

/** Term and session from the title block: "(23. Wahlperiode / 33. Sitzung)". */
export function sessionOf(pieces: TextPiece[]): { term: number; session: number } | null {
  const t = pieces.filter((p) => p.page === 1).map((p) => p.str).join(" ")
  const m = t.match(/\((\d+)\. Wahlperiode \/ (\d+)\. Sitzung\)/)
  return m ? { term: Number(m[1]), session: Number(m[2]) } : null
}

export async function readProtocol(pdf: Uint8Array): Promise<ResultRow[]> {
  const pieces = await extractPieces(pdf)
  const term = sessionOf(pieces)?.term ?? 23
  const lines = toLines(pieces, measureColumns(pieces))
  return readItems(toItems(lines), term)
}
