// Volksinitiative, Volksbegehren, Volksentscheid: the running procedures from the Landeswahlamt's official
// overview ("Übersicht der Volksabstimmungen in Hamburg seit 1997", PDF). Only official facts: title, stage,
// dates, the office's remark verbatim, and the deadline the law sets. No campaign figures, no arguments of
// either side (beteiligungswege-missbrauchsschutz.md, 3.4).
//
// The city publishes the overview under more than one address, and the one linked from its page was older
// (Stand 11.01.2024) than another one (Stand 13.07.2026) on 16.12.2026. We read all and keep the newest "Stand".

import { joinLines } from "@workspace/shared-kernel/text-rules"

export const VOLK_URLS = [
  "https://www.hamburg.de/resource/blob/890736/1532bedd9b6b5874e5b78682dcc155cf/uebersicht-ueber-volksabstimmungen-in-hamburg-data.pdf",
  "https://dokumente.hamburg.de/resource/blob/102486/a011972be4e9f93254d9bc2ed839e749/volksabstimmungen-uebersicht-data.pdf",
]
export const VOLK_PAGE = "https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-inneres-und-sport/volksabstimmungen-102484"

export type VolkStage = "initiative" | "begehren" | "entscheid"

export type VolkProcedure = {
  no: number
  title: string
  stage: VolkStage
  /** Volksinitiative: day the collection was notified to the Senate (or its start). */
  initiativeFrom: string | null
  initiativeTo: string | null
  begehrenFrom: string | null
  begehrenTo: string | null
  entscheidOn: string | null
  /** The office's remark, verbatim. */
  remark: string | null
}

export type VolkOverview = { stand: string; current: VolkProcedure[] }

/** "06.07.2026" or "06.07.26" → "2026-07-06". */
function iso(d: string): string | null {
  const m = d.match(/^(\d{2})\.(\d{2})\.(\d{2}|\d{4})$/)
  if (!m) return null
  const y = m[3]!.length === 2 ? `20${m[3]}` : m[3]!
  return `${y}-${m[2]}-${m[1]}`
}

/** One row of the "Aktuelle Verfahren" table: dates in column order (initiative, begehren, entscheid), then the remark. */
export function readRow(no: number, raw: string): VolkProcedure | null {
  const t = joinLines(raw)
  const title = t.match(/[„"]([^“"]+)[“"]/)?.[1]?.replace(/\s+/g, " ").trim()
  if (!title) return null
  const afterTitle = t.slice(t.indexOf(title) + title.length + 1)
  const remarkAt = afterTitle.search(/\b(?:Die|Der|Das|Nach|Entscheidung|Unterschrifts|Am)\b/)
  const datesPart = remarkAt >= 0 ? afterTitle.slice(0, remarkAt) : afterTitle
  const remark = remarkAt >= 0 ? afterTitle.slice(remarkAt).trim() : null
  // Ranges ("23.06.23 – 15.12.23") and single dates, in column order. "─" marks an empty column.
  const cells: { from: string | null; to: string | null }[] = []
  for (const m of datesPart.matchAll(/(\d{2}\.\d{2}\.\d{2,4})(?:\s*[-–]\s*(\d{2}\.\d{2}\.\d{2,4}))?|[─_]/g)) {
    if (!m[1]) {
      cells.push({ from: null, to: null })
      continue
    }
    cells.push({ from: iso(m[1]), to: m[2] ? iso(m[2]) : null })
  }
  const [ini, beg, ent] = [cells[0], cells[1], cells[2]]
  const stage: VolkStage = ent?.from ? "entscheid" : beg?.from ? "begehren" : "initiative"
  return {
    no,
    title,
    stage,
    initiativeFrom: ini?.from ?? null,
    initiativeTo: ini?.to ?? null,
    begehrenFrom: beg?.from ?? null,
    begehrenTo: beg?.to ?? null,
    entscheidOn: ent?.from ?? null,
    remark,
  }
}

/** The overview's text (from the PDF) → its "Stand" and the running procedures. */
export function parseVolk(text: string): VolkOverview {
  const stand = text.match(/Stand:\s*(\d{2}\.\d{2}\.\d{4})/)?.[1]
  if (!stand) throw new Error("Volksabstimmungen: no 'Stand' in the overview (layout changed?)")
  const start = text.indexOf("Aktuelle Verfahren")
  const end = text.indexOf("Abgeschlossene Verfahren")
  if (start < 0) throw new Error("Volksabstimmungen: no 'Aktuelle Verfahren' section")
  const section = text.slice(start, end > start ? end : undefined)
  const current: VolkProcedure[] = []
  // A row starts with its running number before the quoted title ("70 „Demokratie …“").
  const starts = [...section.matchAll(/(?:^|\n)(\d{2,3})\s*\n?\s*(?:Volksinitiative\s+|Referendumsbegehren\s+)?[„"]/g)]
  starts.forEach((m, i) => {
    const from = m.index! + m[0].indexOf(m[1]!)
    const to = i + 1 < starts.length ? starts[i + 1]!.index! : section.length
    const row = readRow(Number(m[1]), section.slice(from + m[1]!.length, to))
    if (row) current.push(row)
  })
  return { stand: iso(stand)!, current }
}

/** The law's deadline for a Volksinitiative: lists are due at the latest six months after the notice (§ 3 Abs. 3 VAbstG). */
export function initiativeDeadline(notified: string): string {
  const d = new Date(`${notified}T12:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + 6)
  return d.toISOString().slice(0, 10)
}
