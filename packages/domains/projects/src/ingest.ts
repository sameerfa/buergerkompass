import { and, asc, eq, isNull, lt, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchJson, fetchWithRetry, HH_API, ogcFeatures, type Feature } from "@workspace/db/http"
import { track } from "@workspace/db/ops"
import { draftPlan, draftProject, hasDrafts, PLAN_DRAFT_VERSION, textHash } from "@workspace/drafts"

import { items } from "./schema"
import { hamburgDate, isRoadworks, type MeldungProps, parseMeldung, reportKey, roadworksTexts, VERKEHR_WFS } from "./verkehr"

type BaustelleProps = {
  titel?: string
  organisation?: string
  anlass?: string
  umfang?: string
  baubeginn?: string
  bauende?: string
  mehrwert?: string
  istoepnveingeschraenkt?: boolean
  oevnveinschraenkungen?: string
  internetlink?: string
  hatinternetlink?: boolean
  umleitungsbeschreibung?: string
  einschraenkungsbegruendung?: string
  parkraumeinschraenkung?: string
  letzteaktualisierung?: string
}

type BplanProps = { plan?: string; hotlink_iv?: string; feststellung?: string }
type BplanFestProps = { geltendes_planrecht?: string; planrecht?: string; begruendung?: string; feststellungsdatum?: string }

/** Finished plans are shown this long after they took effect (same window as other finished items). */
const DONE_YEARS = 2

/** "01.04.2020" → "2020-04-01" */
export function deDate(v?: string): string | null {
  const m = v?.match(/^(\d{2})\.(\d{2})\.(\d{4})/)
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null
}

/**
 * "Barmbek-Nord44" → "Barmbek-Nord 44", "Marienthal37-Eilbek16" → "Marienthal 37 / Eilbek 16",
 * "Blankenese20(1Aend)" → "Blankenese 20 (1. Änderung)", "Barmbek-Nord45(Aufhebung)" → "Barmbek-Nord 45 (Aufhebung)"
 */
export function planName(raw: string): string {
  return raw
    .replace(/\((\d+)\s*Aend\)/g, "($1. Änderung)")
    .replace(/\s*\(/g, " (")
    .replace(/([A-Za-zÄÖÜäöüß])(\d)/g, "$1 $2")
    .replace(/(\d)\s*-\s*(?=[A-Za-zÄÖÜäöüß])/g, "$1 / ")
    .replace(/\s+/g, " ")
    .trim()
}

const MAX_DRAFTS_PER_RUN = 40

/** All construction sites (~140). Stage from the dates; sites that vanish become "done". */
export async function ingestBaustellen() {
  return track("projects:baustellen", async () => {
    const runStart = new Date()
    const today = runStart.toISOString().slice(0, 10)
    let n = 0
    for await (const page of ogcFeatures<BaustelleProps>(`${HH_API}/baustellen/collections/baustelle/items?f=json&limit=500`)) {
      for (const f of page) {
        if (!f.geometry || f.id === undefined) continue
        const p = f.properties
        const gj = JSON.stringify(f.geometry)
        const endsOn = deDate(p.bauende)
        const stage = endsOn && endsOn < today ? "done" : "underway"
        const geom = sql`ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326)`
        const pt = sql`ST_PointOnSurface(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326))`
        await db()
          .insert(items)
          .values({
            id: `bs:${f.id}`,
            source: "baustelle",
            stage,
            title: p.titel ?? "Baustelle",
            org: p.organisation ?? null,
            startsOn: deDate(p.baubeginn),
            endsOn,
            link: p.hatinternetlink === false ? null : (p.internetlink ?? null),
            lat: sql`ST_Y(${pt})` as unknown as number,
            lon: sql`ST_X(${pt})` as unknown as number,
            geom: geom as unknown as string,
            props: p as Record<string, unknown>,
            lastSeen: runStart,
            goneAt: null,
          })
          .onConflictDoUpdate({
            target: items.id,
            set: {
              stage: sql`excluded.stage`,
              title: sql`excluded.title`,
              org: sql`excluded.org`,
              startsOn: sql`excluded.starts_on`,
              endsOn: sql`excluded.ends_on`,
              link: sql`excluded.link`,
              lat: sql`excluded.lat`,
              lon: sql`excluded.lon`,
              geom: sql`excluded.geom`,
              props: sql`excluded.props`,
              lastSeen: runStart,
              goneAt: null,
            },
          })
        n++
      }
    }
    if (n === 0) throw new Error("no construction sites returned")
    // Gone from Bauweiser = finished (or cancelled): keep it as "Schon da".
    await db()
      .update(items)
      .set({ goneAt: runStart, stage: "done" })
      .where(and(eq(items.source, "baustelle"), lt(items.lastSeen, runStart), isNull(items.goneAt)))
    await fillBezirk()
    return n
  })
}

/**
 * Roadworks from the police traffic reports (current reports only, a few hundred citywide). Bauweiser has
 * only the larger coordinated sites; these are the short closures and narrowings in side streets. Several
 * report parts (…/58.1, …/58.2) are one site. Texts come from the report itself, no AI. Sites that leave
 * the current reports are over: they are marked done and no longer shown (no "Schon da" for a 3-day closure).
 */
export async function ingestVerkehrsBaustellen() {
  return track("projects:verkehr", async () => {
    const runStart = new Date()
    const today = runStart.toISOString().slice(0, 10)
    const url = `${VERKEHR_WFS}?service=WFS&version=2.0.0&request=GetFeature&typeNames=de.hh.up:hauptmeldungen_aktuell&outputFormat=${encodeURIComponent("application/geo+json")}&count=5000`
    const fc = await fetchJson<{ features?: Feature<MeldungProps>[] }>(url)
    const all = fc.features ?? []
    if (!all.length) throw new Error("no traffic reports returned")
    const seen = new Set<string>()
    let n = 0
    for (const f of all) {
      const p = f.properties
      const key = reportKey(p.id)
      if (!f.geometry || !key || seen.has(key) || !isRoadworks(p)) continue
      const endsOn = hamburgDate(p.end)
      if (endsOn && endsOn < today) continue
      seen.add(key)
      const m = parseMeldung(p.description!)
      const texts = roadworksTexts(m)
      const gj = JSON.stringify(f.geometry)
      // The service sends ETRS89 / UTM 32N (EPSG:25832).
      const geom = sql`ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 25832), 4326)`
      const pt = sql`ST_PointOnSurface(ST_Transform(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 25832), 4326))`
      const row = {
        stage: "underway" as const,
        title: texts.title.de,
        org: "Polizei Hamburg",
        startsOn: hamburgDate(p.start),
        endsOn,
        short: texts.title,
        about: texts.about,
        forYou: texts.forYou,
        props: { ...p, road: m.road, section: m.section } as Record<string, unknown>,
      }
      await db()
        .insert(items)
        .values({
          id: `vm:${key}`,
          source: "verkehr",
          ...row,
          link: null,
          lat: sql`ST_Y(${pt})` as unknown as number,
          lon: sql`ST_X(${pt})` as unknown as number,
          geom: geom as unknown as string,
          // Taken word for word from the report: nothing to review.
          reviewed: true,
          lastSeen: runStart,
        })
        .onConflictDoUpdate({
          target: items.id,
          set: {
            ...row,
            lat: sql`excluded.lat`,
            lon: sql`excluded.lon`,
            geom: sql`excluded.geom`,
            lastSeen: runStart,
            goneAt: null,
          },
        })
      n++
    }
    await db()
      .update(items)
      .set({ goneAt: runStart, stage: "done" })
      .where(and(eq(items.source, "verkehr"), lt(items.lastSeen, runStart), isNull(items.goneAt)))
    await fillBezirk()
    return n
  })
}

/** Development plans in progress (~130). Plans that leave the list are finished or stopped. */
export async function ingestBplaene() {
  return track("projects:bplaene", async () => {
    const runStart = new Date()
    let n = 0
    for await (const page of ogcFeatures<BplanProps>(`${HH_API}/bplaene/collections/prosin_imverfahren/items?f=json&limit=500`)) {
      for (const f of page) {
        const plan = f.properties.plan
        if (!f.geometry || !plan) continue
        const gj = JSON.stringify(f.geometry)
        const geom = sql`ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326)`
        const pt = sql`ST_PointOnSurface(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326))`
        await db()
          .insert(items)
          .values({
            id: `bp:${plan}`,
            source: "bplan",
            stage: "planned",
            title: planName(plan),
            link: f.properties.hotlink_iv ?? null,
            lat: sql`ST_Y(${pt})` as unknown as number,
            lon: sql`ST_X(${pt})` as unknown as number,
            geom: geom as unknown as string,
            props: f.properties as Record<string, unknown>,
            lastSeen: runStart,
          })
          .onConflictDoUpdate({
            target: items.id,
            set: {
              // A plan already in force (ends_on = date it took effect) stays done.
              stage: sql`case when ${items.endsOn} is not null then 'done' else 'planned' end`,
              title: sql`excluded.title`,
              link: sql`excluded.link`,
              lat: sql`excluded.lat`,
              lon: sql`excluded.lon`,
              geom: sql`excluded.geom`,
              props: sql`excluded.props`,
              lastSeen: runStart,
              goneAt: null,
            },
          })
        n++
      }
    }
    if (n === 0) throw new Error("no development plans returned")
    await db()
      .update(items)
      .set({ goneAt: runStart, stage: "done" })
      .where(and(eq(items.source, "bplan"), lt(items.lastSeen, runStart), isNull(items.goneAt), isNull(items.endsOn)))
    await fillBezirk()
    return n
  })
}

/**
 * Development plans that took effect in the last two years (bplaene/hh_hh_festgestellt, ~3000 in total
 * back to the 1950s). Same id as the in-progress plan, so a plan moves from "planned" to "done".
 * The API's CQL rejects comparisons on this date-shaped string field, so filter by year with LIKE.
 */
export async function ingestBplaeneFestgestellt() {
  return track("projects:bplaene-fest", async () => {
    const runStart = new Date()
    const today = runStart.toISOString().slice(0, 10)
    const cutoff = addYearsIso(today, -DONE_YEARS)
    const years = Array.from({ length: DONE_YEARS + 1 }, (_, i) => Number(cutoff.slice(0, 4)) + i)
    const filter = years.map((y) => `feststellungsdatum LIKE '${y}%'`).join(" OR ")
    const url = `${HH_API}/bplaene/collections/hh_hh_festgestellt/items?f=json&limit=500&filter-lang=cql2-text&filter=${encodeURIComponent(filter)}`
    let n = 0
    for await (const page of ogcFeatures<BplanFestProps>(url)) {
      for (const f of page) {
        const p = f.properties
        const plan = p.geltendes_planrecht
        const inForce = p.feststellungsdatum?.slice(0, 10)
        if (!f.geometry || !plan || !inForce || inForce < cutoff || inForce > today) continue
        const gj = JSON.stringify(f.geometry)
        const geom = sql`ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326)`
        const pt = sql`ST_PointOnSurface(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326))`
        await db()
          .insert(items)
          .values({
            id: `bp:${plan}`,
            source: "bplan",
            stage: "done",
            title: planName(plan),
            endsOn: inForce,
            link: p.planrecht ?? null,
            lat: sql`ST_Y(${pt})` as unknown as number,
            lon: sql`ST_X(${pt})` as unknown as number,
            geom: geom as unknown as string,
            props: p as Record<string, unknown>,
            lastSeen: runStart,
          })
          .onConflictDoUpdate({
            target: items.id,
            set: {
              stage: "done",
              title: sql`excluded.title`,
              endsOn: sql`excluded.ends_on`,
              link: sql`excluded.link`,
              lat: sql`excluded.lat`,
              lon: sql`excluded.lon`,
              geom: sql`excluded.geom`,
              props: sql`excluded.props`,
              lastSeen: runStart,
              goneAt: null,
            },
          })
        n++
      }
    }
    if (n === 0) throw new Error("no finished development plans returned")
    await fillBezirk()
    return n
  })
}

/** "2026-11-21", -2 → "2024-11-21" */
function addYearsIso(iso: string, years: number): string {
  return `${Number(iso.slice(0, 4)) + years}${iso.slice(4)}`
}

/** Bezirk via the polygons from the Area domain's table (same database, read-only join). */
async function fillBezirk() {
  await db().execute(sql`
    update projects.items i set bezirk = b.name
    from area.bezirke b
    where i.bezirk is null and ST_Intersects(b.geom, ST_SetSRID(ST_MakePoint(i.lon, i.lat), 4326))`)
}

/** Plain-language drafts for construction sites whose official text is new or changed. Capped per run to bound cost. */
export async function draftNewProjects() {
  if (!hasDrafts()) return { id: "projects:drafts", ok: true, skipped: true }
  return track("projects:drafts", async () => {
    const rows = await db()
      .select()
      .from(items)
      .where(and(eq(items.source, "baustelle"), isNull(items.goneAt), eq(items.reviewed, false)))
    const todo: { id: string; title: string; text: string; hash: string }[] = []
    for (const r of rows) {
      const p = r.props as BaustelleProps
      const text = [
        p.anlass && `Anlass: ${p.anlass}`,
        p.umfang && `Umfang/Einschränkungen: ${p.umfang}`,
        p.oevnveinschraenkungen && `Bus und Bahn: ${p.oevnveinschraenkungen}`,
        p.umleitungsbeschreibung && `Umleitung: ${p.umleitungsbeschreibung}`,
        p.mehrwert && `Nutzen: ${p.mehrwert}`,
        `Zeitraum: ${p.baubeginn ?? "?"} bis ${p.bauende ?? "?"}`,
      ]
        .filter(Boolean)
        .join("\n")
      const hash = textHash(r.title, text)
      if (hash !== r.textHash) todo.push({ id: r.id, title: r.title, text, hash })
      if (todo.length >= MAX_DRAFTS_PER_RUN) break
    }
    let done = 0
    for (let i = 0; i < todo.length; i += 5) {
      const results = await Promise.all(
        todo.slice(i, i + 5).map(async (t) => {
          const d = await draftProject({ kind: "Baustelle", title: t.title, text: t.text })
          if (!d) return 0
          await db().update(items).set({ short: d.short, about: d.about, forYou: d.forYou, textHash: t.hash }).where(eq(items.id, t.id))
          return 1
        })
      )
      done += results.reduce<number>((a, b) => a + b, 0)
    }
    return done
  })
}

/** Some plans link only to the Bezirk's overview of all plans: nothing to read about this one plan there. */
export function isPlanPage(url: string | null | undefined): url is string {
  return Boolean(url && /^https:\/\/www\.hamburg\.de\//.test(url) && !/\/bebauungsplaene\/?$/.test(url))
}

/** Main text of a hamburg.de page: the <main> part without scripts, menus and markup. */
export function planPageText(html: string): string {
  const main = html.match(/<main[\s\S]*?<\/main>/i)?.[0] ?? html
  return main
    .replace(/<(script|style|nav|noscript|svg|form|button)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|li|h\d|dd|dt|tr|div)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .split("\n")
    .map((l) => l.replace(/\s+/g, " ").trim())
    .filter((l) => l.length > 2)
    .join("\n")
    .slice(0, 15000)
}

/** A plan's page is read again after this long (plans change slowly). */
const PLAN_PAGE_DAYS = 30
const PLANS_PER_RUN = 25

/**
 * Plain words for Bebauungspläne in progress, from each plan's page on hamburg.de (what is meant to be
 * built, what it would mean nearby, "Mehr dazu"). Pages not read yet first; a page is re-read after 30 days
 * and only re-drafted when its text changed. Without a page the plan keeps the general explanation.
 */
export async function draftBplaene(budgetMs = 60_000) {
  if (!hasDrafts()) return { id: "projects:bplan-drafts", ok: true, skipped: true }
  return track("projects:bplan-drafts", async () => {
    const started = Date.now()
    const rows = await db()
      .select({ id: items.id, title: items.title, link: items.link, textHash: items.textHash, about: items.about })
      .from(items)
      .where(
        and(
          eq(items.source, "bplan"),
          eq(items.stage, "planned"),
          isNull(items.goneAt),
          eq(items.reviewed, false),
          sql`(${items.pageAt} is null or ${items.pageAt} < now() - make_interval(days => ${PLAN_PAGE_DAYS}))`
        )
      )
      .orderBy(sql`${items.pageAt} is not null`, asc(items.pageAt))
      .limit(PLANS_PER_RUN * 2)
    const todo = rows.filter((r) => isPlanPage(r.link)).slice(0, PLANS_PER_RUN)
    let done = 0
    for (let i = 0; i < todo.length; i += 5) {
      if (Date.now() - started > budgetMs) break
      const results = await Promise.all(
        todo.slice(i, i + 5).map(async (r) => {
          try {
            const res = await fetchWithRetry(r.link!, { headers: { accept: "text/html" } }, 2, 15_000)
            if (!res.ok) throw new Error(`HTTP ${res.status}`)
            const text = planPageText(await res.text())
            const hash = textHash(`plan-v${PLAN_DRAFT_VERSION}`, text)
            if (hash === r.textHash && r.about) {
              await db().update(items).set({ pageAt: new Date() }).where(eq(items.id, r.id))
              return 0
            }
            const d = text.length > 200 ? await draftPlan({ name: r.title, text }) : null
            await db()
              .update(items)
              .set(d ? { short: d.short, about: d.about, forYou: d.forYou, more: d.more, textHash: hash, pageAt: new Date() } : { pageAt: new Date() })
              .where(eq(items.id, r.id))
            return d ? 1 : 0
          } catch (e) {
            console.error("[projects] plan page failed:", r.link, e instanceof Error ? e.message : e)
            await db().update(items).set({ pageAt: new Date() }).where(eq(items.id, r.id))
            return 0
          }
        })
      )
      done += results.reduce<number>((a, b) => a + b, 0)
    }
    return done
  })
}
