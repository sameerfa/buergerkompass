// Turns a protocol PDF into result rows. Text extraction keeps each piece's position, because the
// protocol is a table (TOP | Drucksache | Inhalt | Ergebnis) and reading order alone mixes the columns.
import { getDocumentProxy } from "unpdf"

import { parseOutcome, type Outcome } from "./outcome"

/** Bump when the reading rules change: every protocol is read again on the next run. 0 = not ready yet. */
export const PARSER_VERSION = 0

export type TextPiece = { page: number; x: number; y: number; w: number; str: string }

export type ResultRow = {
  top: string | null
  drucksache: string | null
  title: string | null
  submitter: string | null
  raw: string
  page: number | null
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

export function toRow(base: Omit<ResultRow, keyof Outcome | "committee">, rawResult: string): ResultRow {
  const o = parseOutcome(rawResult)
  return { ...base, ...o, committee: o.committee ?? null }
}

/** Layout rules follow once real protocols are in tests/fixtures; until then nothing is written. */
export async function readProtocol(pdf: Uint8Array): Promise<ResultRow[]> {
  await extractPieces(pdf)
  return []
}
