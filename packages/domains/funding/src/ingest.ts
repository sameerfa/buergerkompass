import { sql } from "drizzle-orm"
import { readSheet } from "read-excel-file/node"
import { db } from "@workspace/db"
import { fetchJson, fetchWithRetry } from "@workspace/db/http"
import { isStale, track } from "@workspace/db/ops"

import { grants } from "./schema"

const CKAN = "https://suche.transparenz.hamburg.de/api/3/action/package_show?id="

type Pkg = { success: boolean; result?: { resources?: { url?: string; format?: string; name?: string }[] } }

/** Newest "zuwendungsvorgaenge-<year>" dataset that exists, and its XLSX URL. */
export async function findGrantsFile(now = new Date()): Promise<string> {
  for (let y = now.getFullYear(); y >= now.getFullYear() - 2; y--) {
    try {
      const pkg = await fetchJson<Pkg>(`${CKAN}zuwendungsvorgaenge-${y}`)
      const res = pkg.result?.resources?.find((r) => /xlsx?/i.test(r.format ?? "") || /\.xlsx?$/i.test(r.url ?? ""))
      if (pkg.success && res?.url) return res.url
    } catch {
      // try the year before
    }
  }
  throw new Error("no zuwendungsvorgaenge dataset found")
}

const ORG = /(e\.\s?V\.|\beV\b|gGmbH|GmbH|mbH|\bAG\b|\bKG\b|\bUG\b|\bSE\b|eG\b|Stiftung|Verein|Verband|Schule|Kirche|Gemeinde|Universit|Hochschule|Institut|Genossenschaft|Bund|Hamburg|Zentrum|Initiative|Netzwerk|Projekt|Haus\b|Theater|Museum|Club|Klub|werk|gemeinn|Diakonie|Caritas|Kita|Kinder|Jugend|Sport|Förder|Landes|Bezirk|Amt|Behörde|Hilfe|Kultur|Ltd|Inc\b|Gesellschaft|Akademie|Arbeit|Senat|Universität|Klinik|Krankenhaus|Rat\b|Forum|Büro|Agentur|Stadtteil|Quartier|Hochbahn|Hafen|Ensemble|Chor|Orchester|Festival|Kollektiv|Partner)/i

export function isPublicRecipient(name: string | null): boolean {
  return Boolean(name && ORG.test(name))
}

/** Excel serial dates and "dd.mm.yyyy" strings → ISO date. */
export function toIso(v: unknown): string | null {
  if (v == null || v === "") return null
  // A date cell the reader didn't recognise as one: Excel counts days from 30.12.1899 (1900 system).
  if (typeof v === "number") return v > 0 && v < 2958466 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5).toISOString().slice(0, 10) : null
  if (v instanceof Date) return v.toISOString().slice(0, 10)
  const m = String(v).match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/)
  if (m) return `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`
  const iso = String(v).match(/^(\d{4}-\d{2}-\d{2})/)
  return iso?.[1] ?? null
}

function num(v: unknown): number | null {
  if (typeof v === "number") return v
  if (v == null) return null
  const s = String(v).replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Finds a column by words in its header, so small header changes between years don't break the import. */
function col(headers: string[], ...words: string[]): string | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß]/g, "")
  return headers.find((h) => words.every((w) => norm(h).includes(norm(w))))
}

export type GrantRow = typeof grants.$inferInsert

/** The first sheet as objects keyed by its header row (empty cells null), like a CSV with a header. */
async function sheetRows(buf: ArrayBuffer): Promise<Record<string, unknown>[]> {
  const [head, ...body] = await readSheet(buf)
  if (!head) return []
  const keys = head.map((v) => (v == null ? "" : String(v).trim()))
  return body.map((cells) => Object.fromEntries(keys.flatMap((k, i) => (k ? [[k, cells[i] ?? null]] : []))))
}

/** Parses the workbook (.xlsx, first sheet) and keeps the latest decision per grant. */
export async function parseGrants(buf: ArrayBuffer): Promise<GrantRow[]> {
  const rows = await sheetRows(buf)
  if (!rows.length) return []
  const h = Object.keys(rows[0]!)
  const c = {
    inez: col(h, "inez"),
    date: col(h, "bescheiddatum"),
    kind: col(h, "bescheidart"),
    recipient: col(h, "empfänger") ?? col(h, "empfaenger"),
    authority: col(h, "behörde") ?? col(h, "behoerde"),
    office: col(h, "dienststelle"),
    purpose: col(h, "zweck"),
    from: col(h, "zeitraum", "von"),
    to: col(h, "zeitraum", "bis"),
    fkind: col(h, "förderungsart") ?? col(h, "foerderungsart"),
    sum: col(h, "zuwendungssumme") ?? col(h, "summe"),
  }
  if (!c.inez || !c.sum) throw new Error(`unexpected headers: ${h.join(", ")}`)

  const latest = new Map<string, GrantRow>()
  for (const r of rows) {
    const inez = String(r[c.inez] ?? "").trim()
    if (!inez) continue
    const decidedOn = toIso(c.date ? r[c.date] : null)
    const prev = latest.get(inez)
    if (prev && (prev.decidedOn ?? "") > (decidedOn ?? "")) continue
    const recipient = c.recipient ? (String(r[c.recipient] ?? "").trim() || null) : null
    latest.set(inez, {
      inez,
      decidedOn,
      year: decidedOn ? Number(decidedOn.slice(0, 4)) : null,
      decisionKind: c.kind ? (String(r[c.kind] ?? "").trim() || null) : null,
      recipient,
      recipientPublic: isPublicRecipient(recipient),
      authority: c.authority ? (String(r[c.authority] ?? "").trim() || null) : null,
      office: c.office ? (String(r[c.office] ?? "").trim() || null) : null,
      purpose: c.purpose ? (String(r[c.purpose] ?? "").trim() || null) : null,
      periodFrom: toIso(c.from ? r[c.from] : null),
      periodTo: toIso(c.to ? r[c.to] : null),
      kind: c.fkind ? (String(r[c.fkind] ?? "").trim() || null) : null,
      amount: num(r[c.sum]),
    })
  }
  return [...latest.values()].filter((g) => !/rückforderung|aufhebung/i.test(g.decisionKind ?? ""))
}

/** Weekly: the file changes once a year, but it's cheap to check. */
export async function ingestGrants(force = false) {
  if (!force && !(await isStale("funding:grants", 7 * 24 * 3600 * 1000))) return { id: "funding:grants", ok: true, skipped: true }
  return track("funding:grants", async () => {
    const url = await findGrantsFile()
    const res = await fetchWithRetry(url, {}, 3, 120_000)
    if (!res.ok) throw new Error(`${res.status} for ${url}`)
    const rows = await parseGrants(await res.arrayBuffer())
    for (let i = 0; i < rows.length; i += 1000) {
      await db()
        .insert(grants)
        .values(rows.slice(i, i + 1000))
        .onConflictDoUpdate({
          target: grants.inez,
          set: {
            decidedOn: sql`excluded.decided_on`,
            year: sql`excluded.year`,
            decisionKind: sql`excluded.decision_kind`,
            recipient: sql`excluded.recipient`,
            recipientPublic: sql`excluded.recipient_public`,
            authority: sql`excluded.authority`,
            office: sql`excluded.office`,
            purpose: sql`excluded.purpose`,
            periodFrom: sql`excluded.period_from`,
            periodTo: sql`excluded.period_to`,
            kind: sql`excluded.kind`,
            amount: sql`excluded.amount`,
          },
        })
    }
    // Grants whose latest decision became a recovery/cancellation leave the table.
    const keep = new Set(rows.map((r) => r.inez))
    const existing = await db().select({ inez: grants.inez }).from(grants)
    const drop = existing.map((e) => e.inez).filter((id) => !keep.has(id))
    for (let i = 0; i < drop.length; i += 1000) {
      await db().execute(sql`delete from funding.grants where inez = any(${drop.slice(i, i + 1000)})`)
    }
    return rows.length
  })
}
