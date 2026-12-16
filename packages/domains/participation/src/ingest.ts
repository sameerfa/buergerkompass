import { sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchJson, fetchText, fetchWithRetry, type Feature } from "@workspace/db/http"
import { track } from "@workspace/db/ops"

import { extractText, getDocumentProxy } from "unpdf"
import { deadlineAfter } from "@workspace/shared-kernel/text-rules"

import { ANZEIGER_INDEX, berlinTime, isRelevant, noticeText, parseIndex, parseIssue, readNotice } from "./anzeiger"
import { DIPLAN_URL, parseDiplan, parseUvp, UVP_URL, type Hearing } from "./hearings"
import { hearings, surveys, volk } from "./schema"
import { parseVolk, VOLK_URLS, type VolkOverview } from "./volk"

type CockpitProps = {
  id?: string
  proceeding?: string
  description?: string | null
  districts?: string
  themes?: string
  status?: string
  dateStart?: string
  dateEnd?: string
  responsible?: string
  numberContributions?: number
  numberComments?: number
  documentation?: { name?: string; url?: string }[]
  link?: string
}

const COCKPIT = "https://beteiligung.hamburg/drupal/dipas/navigator/cockpitdatamap"

/** The whole DIPAS list (~140 entries, ~220 KB) once a day. */
export async function ingestDipas() {
  return track("participation:dipas", async () => {
    const fc = await fetchJson<{ features: Feature<CockpitProps>[] }>(COCKPIT)
    let n = 0
    for (const f of fc.features ?? []) {
      const p = f.properties
      if (!p.id || !p.proceeding) continue
      const c = (f.geometry?.coordinates ?? []) as number[]
      const lon = Number(c[0])
      const lat = Number(c[1])
      const hasPt = Number.isFinite(lat) && Number.isFinite(lon)
      const row = {
        id: p.id,
        title: p.proceeding,
        description: p.description ?? null,
        districts: p.districts ?? null,
        themes: p.themes ?? null,
        status: p.status ?? "inaktiv",
        startsAt: p.dateStart ? new Date(p.dateStart) : null,
        endsAt: p.dateEnd ? new Date(p.dateEnd) : null,
        responsible: p.responsible ?? null,
        link: p.link ? p.link.replace(/\/?#$/, "") : null,
        contributions: p.numberContributions ?? null,
        comments: p.numberComments ?? null,
        documentation: p.documentation ?? [],
        lat: hasPt ? lat : null,
        lon: hasPt ? lon : null,
        geom: (hasPt ? sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)` : null) as unknown as string,
        lastSeen: new Date(),
      }
      await db()
        .insert(surveys)
        .values(row)
        .onConflictDoUpdate({
          target: surveys.id,
          set: {
            title: sql`excluded.title`,
            description: sql`excluded.description`,
            districts: sql`excluded.districts`,
            themes: sql`excluded.themes`,
            status: sql`excluded.status`,
            startsAt: sql`excluded.starts_at`,
            endsAt: sql`excluded.ends_at`,
            responsible: sql`excluded.responsible`,
            link: sql`excluded.link`,
            contributions: sql`excluded.contributions`,
            comments: sql`excluded.comments`,
            documentation: sql`excluded.documentation`,
            lat: sql`excluded.lat`,
            lon: sql`excluded.lon`,
            geom: sql`excluded.geom`,
            lastSeen: sql`excluded.last_seen`,
          },
        })
      n++
    }
    if (n === 0) throw new Error("DIPAS returned no projects")
    return n
  })
}

async function saveHearing(h: Hearing) {
  const geom = h.bbox
    ? sql`ST_MakeEnvelope(${h.bbox[0]}, ${h.bbox[1]}, ${h.bbox[2]}, ${h.bbox[3]}, 4326)`
    : h.lat != null && h.lon != null
      ? sql`ST_SetSRID(ST_MakePoint(${h.lon}, ${h.lat}), 4326)`
      : null
  const row = {
    id: h.id,
    source: h.source,
    title: h.title,
    about: h.about,
    startsAt: h.startsAt,
    endsAt: h.endsAt,
    responsible: h.responsible,
    link: h.link,
    notice: h.notice,
    hearingAt: h.hearingAt,
    kind: h.kind,
    place: h.place,
    planKey: h.planKey,
    objectionUntil: h.objectionUntil,
    bezirk: h.bezirk,
    lat: h.lat,
    lon: h.lon,
    geom: geom as unknown as string,
    lastSeen: new Date(),
  }
  const { id: _id, ...set } = row
  await db().insert(hearings).values(row).onConflictDoUpdate({ target: hearings.id, set })
}

/**
 * Deadlines to have a say, once a day: land-use plans on DiPlanBeteiligung (only those in participation
 * are listed, so ended ones simply stay with their end date) and UVP projects in Hamburg.
 * One source failing doesn't stop the others; the step fails only if all do.
 */
export async function ingestHearings() {
  return track("participation:hearings", async () => {
    const errors: string[] = []
    let n = 0
    for (const [name, load] of [
      ["DiPlanBeteiligung", async () => parseDiplan(await fetchText(DIPLAN_URL))],
      ["UVP", async () => withObjectionDeadlines(parseUvp(await fetchText(UVP_URL)))],
      ["Amtlicher Anzeiger", () => readAnzeiger()],
    ] as const) {
      try {
        for (const h of await load()) {
          await saveHearing(h)
          n++
        }
      } catch (e) {
        errors.push(`${name}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    if (errors.length === 3) throw new Error(errors.join("; "))
    if (errors.length) console.error(`[hearings] ${errors[0]}`)
    return n
  })
}

export async function pdfText(url: string): Promise<string> {
  const res = await fetchWithRetry(url, {}, 2, 45_000)
  if (!res.ok) throw new Error(`${res.status} for ${url}`)
  const doc = await getDocumentProxy(new Uint8Array(await res.arrayBuffer()))
  const { text } = await extractText(doc, { mergePages: true })
  return text
}

/**
 * The UVP data has the display period but not the deadline for objections. The official notice (a PDF the
 * authority attaches) says it: "Einwendungen … können demnach bis zum 14. Oktober 2026 …". Only for
 * displays that ended at most 6 weeks ago or are still running.
 */
export async function withObjectionDeadlines(list: Hearing[]): Promise<Hearing[]> {
  const recent = Date.now() - 42 * 24 * 3600 * 1000
  for (const h of list) {
    if (!h.notice || !h.endsAt || h.endsAt.getTime() < recent) continue
    try {
      const iso = deadlineAfter(await pdfText(h.notice), /Einwendungen|Äußerungen/i)
      const until = iso ? berlinTime(iso, "23:59") : null
      // A deadline before the display ends would be a misread (another date in the notice): ignore it.
      if (until && until >= h.endsAt) h.objectionUntil = until
    } catch (e) {
      console.error(`[hearings] notice ${h.notice}: ${e instanceof Error ? e.message : e}`)
    }
  }
  return list
}

/** Notices from the last two pages of issues (~20 issues, about 10 weeks): only issues with a relevant title are read as PDF. */
export async function readAnzeiger(pages = 2): Promise<Hearing[]> {
  const issues = []
  for (let p = 1; p <= pages; p++) issues.push(...parseIndex(await fetchText(p === 1 ? ANZEIGER_INDEX : `${ANZEIGER_INDEX}?paged1=${p}`)))
  if (!issues.length) throw new Error("Amtlicher Anzeiger: no issues on the overview (page layout changed?)")
  const out: Hearing[] = []
  for (const issue of issues) {
    const toc = parseIssue(await fetchText(issue.url))
    if (!toc) continue
    const rows = toc.rows.filter((r) => isRelevant(r.title))
    if (!rows.length) continue
    const text = await pdfText(toc.pdf)
    for (const r of rows) {
      const notice = noticeText(text, r.title)
      const h = notice ? readNotice({ issue: toc, issueUrl: issue.url, title: r.title, page: r.page, text: notice }) : null
      if (h) out.push(h)
      else console.error(`[hearings] Anzeiger ${toc.year}/${toc.number} S. ${r.page}: not read: ${r.title.slice(0, 80)}`)
    }
  }
  return out
}

/**
 * Volksinitiativen, Volksbegehren, Volksentscheide: read every published copy of the Landeswahlamt's overview
 * and keep the newest "Stand"; the running procedures replace the stored ones.
 */
export async function ingestVolk() {
  return track("participation:volk", async () => {
    let best: { o: VolkOverview; url: string } | null = null
    const errors: string[] = []
    for (const url of VOLK_URLS) {
      try {
        const o = parseVolk(await pdfText(url))
        if (!best || o.stand > best.o.stand) best = { o, url }
      } catch (e) {
        errors.push(`${url}: ${e instanceof Error ? e.message : String(e)}`)
      }
    }
    if (!best) throw new Error(errors.join("; "))
    const { o, url } = best
    await db().transaction(async (tx) => {
      await tx.delete(volk)
      for (const p of o.current) await tx.insert(volk).values({ ...p, stand: o.stand, source: url, lastSeen: new Date() })
    })
    return o.current.length
  })
}
