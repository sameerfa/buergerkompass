import { sql } from "drizzle-orm"
import { parse, type HTMLElement } from "node-html-parser"
import { db } from "@workspace/db"
import { fetchJson, fetchWithRetry } from "@workspace/db/http"
import { extractText, getDocumentProxy } from "unpdf"

import { HANDBOOK_URL, isComplete, readHandbook, type HandbookMember } from "./handbook"
import { isStale, track, triedWithin } from "@workspace/db/ops"

import { mandates } from "./schema"

/**
 * Bürgerschaft members per constituency.
 *
 * abgeordnetenwatch's API refuses server requests (403, Nov 2026) and the Bürgerschaft's own member pages
 * don't name the Wahlkreis. German Wikipedia's member list does (name, Fraktion, Listenplatz, Wahlkreis),
 * read through the MediaWiki API. Names, parties and constituencies are facts; we don't copy Wikipedia prose.
 */
export const WIKI_PAGE = "Liste der Mitglieder der Hamburgischen Bürgerschaft (23. Wahlperiode)"
const API = `https://de.wikipedia.org/w/api.php?action=parse&format=json&formatversion=2&prop=text&redirects=1&page=${encodeURIComponent(WIKI_PAGE)}`

export type MemberRow = {
  name: string
  party: string | null
  listPosition: number | null
  constituencyNo: string | null
  constituencyLabel: string | null
  articleUrl: string | null
}

const clean = (s: string) => s.replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim()

/** Text of a cell without hidden sort keys and footnote markers. */
function cellText(td: HTMLElement): string {
  const copy = parse(td.innerHTML)
  copy.querySelectorAll('[style*="display:none"], .sortkey, sup.reference').forEach((e) => e.remove())
  return clean(copy.text)
}

/** "Fraktion" can be "Grüne", "GRÜNE", "SPD" … ; "fraktionslos" stays as written. */
export function normaliseParty(raw: string): string | null {
  const p = raw.trim()
  if (!p || p === "−" || p === "-") return null
  if (/^gr(ü|ue)ne$/i.test(p)) return "GRÜNE"
  return p
}

/**
 * Parses the member table: finds the wikitable whose header has "Name", "Fraktion" and "Wahlkreis",
 * maps columns by header text (so column order changes don't break it) and handles rowspans.
 */
export function parseMemberTable(html: string): MemberRow[] {
  const root = parse(html)
  for (const table of root.querySelectorAll("table")) {
    const headerRow = table.querySelectorAll("tr").find((tr) => tr.querySelectorAll("th").length > 0)
    if (!headerRow) continue
    const headers = headerRow.querySelectorAll("th").map((th) => cellText(th).toLowerCase())
    const col = (word: string) => headers.findIndex((h) => h.startsWith(word))
    const iName = col("name")
    const iParty = col("fraktion")
    const iList = col("listenplatz")
    const iWk = col("wahlkreis")
    if (iName < 0 || iParty < 0 || iWk < 0) continue

    const out: MemberRow[] = []
    const carry: { cell: HTMLElement; left: number }[] = []
    for (const tr of table.querySelectorAll("tr")) {
      if (tr === headerRow) continue
      const tds = tr.querySelectorAll("td")
      if (!tds.length) continue
      // Rebuild the full row: cells spanning down from earlier rows (rowspan) and across columns (colspan,
      // e.g. one "−" cell covering Listenplatz + Personenstimmen).
      const cells: (HTMLElement | undefined)[] = []
      let k = 0
      for (let c = 0; c < headers.length; ) {
        const spanned = carry[c]
        if (spanned && spanned.left > 0) {
          cells[c] = spanned.cell
          spanned.left--
          c++
          continue
        }
        const td = tds[k++]
        if (!td) break
        const cs = Math.max(1, Number(td.getAttribute("colspan") ?? 1) || 1)
        const rs = Number(td.getAttribute("rowspan") ?? 1)
        for (let j = 0; j < cs && c < headers.length; j++, c++) {
          cells[c] = td
          carry[c] = { cell: td, left: rs > 1 ? rs - 1 : 0 }
        }
      }
      const nameCell = cells[iName]
      if (!nameCell) continue
      const name = cellText(nameCell)
      if (!name) continue
      const href = nameCell.querySelector("a")?.getAttribute("href")
      const wk = cells[iWk] ? cellText(cells[iWk]!) : ""
      const wkNo = wk.match(/^(\d{1,2})\b/)?.[1] ?? null
      const listRaw = iList >= 0 && cells[iList] ? cellText(cells[iList]!) : ""
      const listNo = Number(listRaw.replace(/^0+/, ""))
      out.push({
        name,
        party: normaliseParty(cells[iParty] ? cellText(cells[iParty]!) : ""),
        listPosition: Number.isFinite(listNo) && listNo > 0 ? listNo : null,
        constituencyNo: wkNo,
        constituencyLabel: wkNo ? wk.replace(/^(\d{1,2})\s*/, "$1 - ") : null,
        articleUrl: href && href.startsWith("/wiki/") ? `https://de.wikipedia.org${href}` : null,
      })
    }
    if (out.length >= 100) return out
  }
  return []
}

/** The handbook PDF as text. */
export async function handbookText(): Promise<string> {
  const res = await fetchWithRetry(HANDBOOK_URL, {}, 2, 30_000)
  if (!res.ok) throw new Error(`handbook: HTTP ${res.status}`)
  const doc = await getDocumentProxy(new Uint8Array(await res.arrayBuffer()))
  const { text } = await extractText(doc, { mergePages: true })
  return text
}

/** Sitting members from the handbook, or null with the reason when the read is not complete. */
export async function handbookMembers(): Promise<{ members: HandbookMember[] | null; why: string[] }> {
  const { members, unread } = readHandbook(await handbookText())
  const check = isComplete(members, unread)
  return { members: check.ok ? members.filter((m) => m.active) : null, why: check.why }
}

async function saveHandbook(members: HandbookMember[]) {
  const now = new Date()
  for (const m of members) {
    const row = {
      id: `hb:${m.name}`,
      name: m.name,
      party: m.party,
      constituencyNo: m.constituencyNo,
      constituencyLabel: m.constituencyLabel,
      listPosition: m.listPosition,
      mandateWon: m.constituencyNo ? "constituency" : "list",
      profileUrl: HANDBOOK_URL,
      source: "handbook",
      note: m.note,
      updatedAt: now,
    }
    await db().insert(mandates).values(row).onConflictDoUpdate({ target: mandates.id, set: { ...row, id: undefined } })
  }
  await db().execute(sql`delete from representation.mandates where updated_at < ${now.toISOString()}::timestamptz`)
  return members.length
}

/** Mandates change rarely: weekly is enough. The handbook first; Wikipedia only while the handbook can't be read completely. */
export async function ingestMandates(force = false) {
  // Still on Wikipedia: try the handbook once a day instead of once a week.
  const onWiki = (await db().select({ id: mandates.id }).from(mandates).where(sql`${mandates.source} = 'handbook'`).limit(1)).length === 0
  // 20 h, not 24 h: the nightly run starts at the same minute each day, so "within 24 h" could skip it.
  const due = onWiki ? !(await triedWithin("representation:handbook", 20 * 3600 * 1000)) : await isStale("representation:mandates", 7 * 24 * 3600 * 1000)
  if (!force && !due) {
    return { id: "representation:mandates", ok: true, skipped: true }
  }
  const hb = await track("representation:handbook", async () => {
    const { members, why } = await handbookMembers()
    if (!members) throw new Error(`handbook not complete: ${why.slice(0, 5).join("; ")}`)
    return saveHandbook(members)
  })
  if (hb.ok) return { ...hb, id: "representation:mandates" }
  return track("representation:mandates", async () => {
    const res = await fetchJson<{ parse?: { text?: string } }>(API)
    const rows = parseMemberTable(res.parse?.text ?? "")
    if (rows.length < 100) throw new Error(`member table not recognised (${rows.length} rows)`)
    const now = new Date()
    for (const r of rows) {
      const row = {
        id: `wiki:${r.name}`,
        name: r.name,
        party: r.party,
        constituencyNo: r.constituencyNo,
        constituencyLabel: r.constituencyLabel,
        listPosition: r.listPosition,
        mandateWon: r.constituencyNo ? "constituency" : "list",
        profileUrl: r.articleUrl,
        source: "wikipedia",
        note: null,
        updatedAt: now,
      }
      await db()
        .insert(mandates)
        .values(row)
        .onConflictDoUpdate({
          target: mandates.id,
          set: {
            party: sql`excluded.party`,
            constituencyNo: sql`excluded.constituency_no`,
            constituencyLabel: sql`excluded.constituency_label`,
            listPosition: sql`excluded.list_position`,
            mandateWon: sql`excluded.mandate_won`,
            profileUrl: sql`excluded.profile_url`,
            updatedAt: now,
          },
        })
    }
    // People who left the parliament drop out.
    await db().execute(sql`delete from representation.mandates where updated_at < ${now.toISOString()}::timestamptz`)
    return rows.length
  })
}

/** Kept for the parser tests and in case abgeordnetenwatch opens up again. */
export function fractionName(label?: string): string | null {
  return label ? label.replace(/\s*\(.*\)\s*$/, "").trim() : null
}

export function constituencyNo(label?: string | null): string | null {
  return label?.match(/^\s*(\d+)\b/)?.[1] ?? null
}
