import { and, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchJson, HH_API, type Feature } from "@workspace/db/http"
import type { AreaInfo } from "@workspace/shared-kernel"

import { addresses, bezirke, streets } from "./schema"
import { streetMatcher, type StreetPoint } from "./street-match"

export type HouseProps = {
  strassenname: string
  hausnummer: string
  postleitzahl?: string
  bezirke: string
  postOrtsteil?: string
  ortsteil?: string
  wahlkreisbu?: string
  wahlkreisbt?: string
  wahlkreis_bv?: string
  polizeikommissariat?: string
  grundschule?: string
  finanzamt?: string
  amtsgericht_name?: string
}

/** "Osterstraße 24", "Eiffestraße 60a", "Max-Brauer-Allee, 100" → street + number. */
export function parseAddress(input: string): { street: string; number: string } | null {
  const m = input.trim().match(/^(.*?\D)[\s,]+(\d+\s*[a-zA-Z]?)$/)
  if (!m || !m[1] || !m[2]) return null
  return { street: m[1].replace(/[\s,]+$/, "").trim(), number: m[2].replace(/\s+/g, "").toLowerCase() }
}

function toRow(f: Feature<HouseProps>) {
  const p = f.properties
  const coords = (f.geometry?.coordinates ?? []) as number[]
  const lon = Number(coords[0])
  const lat = Number(coords[1])
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null
  return {
    id: String(f.id ?? `${p.strassenname};${p.hausnummer}`),
    street: p.strassenname,
    number: String(p.hausnummer).toLowerCase(),
    postcode: p.postleitzahl ?? null,
    stadtteil: p.postOrtsteil ?? null,
    ortsteil: p.ortsteil ?? null,
    bezirk: p.bezirke,
    wkBu: p.wahlkreisbu ?? null,
    wkBt: p.wahlkreisbt ?? null,
    wkBv: p.wahlkreis_bv ?? null,
    pk: p.polizeikommissariat ?? null,
    school: p.grundschule ?? null,
    finanzamt: p.finanzamt ?? null,
    amtsgericht: p.amtsgericht_name ?? null,
    lat,
    lon,
    geom: sql`ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)` as unknown as string,
  }
}

export async function upsertHouses(features: Feature<HouseProps>[]): Promise<number> {
  const rows = features.map(toRow).filter((r): r is NonNullable<ReturnType<typeof toRow>> => r !== null)
  if (rows.length === 0) return 0
  await db()
    .insert(addresses)
    .values(rows)
    .onConflictDoUpdate({
      target: addresses.id,
      set: {
        street: sql`excluded.street`,
        number: sql`excluded.number`,
        postcode: sql`excluded.postcode`,
        stadtteil: sql`excluded.stadtteil`,
        ortsteil: sql`excluded.ortsteil`,
        bezirk: sql`excluded.bezirk`,
        wkBu: sql`excluded.wk_bu`,
        wkBt: sql`excluded.wk_bt`,
        wkBv: sql`excluded.wk_bv`,
        pk: sql`excluded.pk`,
        school: sql`excluded.school`,
        finanzamt: sql`excluded.finanzamt`,
        amtsgericht: sql`excluded.amtsgericht`,
        lat: sql`excluded.lat`,
        lon: sql`excluded.lon`,
        geom: sql`excluded.geom`,
        updatedAt: sql`now()`,
      },
    })
  return rows.length
}

function toAreaInfo(r: typeof addresses.$inferSelect): AreaInfo {
  return {
    label: `${r.street} ${r.number}`,
    street: r.street,
    postcode: r.postcode,
    stadtteil: r.stadtteil,
    bezirk: r.bezirk,
    lat: r.lat,
    lon: r.lon,
    wkBu: r.wkBu,
    wkBt: r.wkBt,
    wkBv: r.wkBv,
    pk: r.pk,
    school: r.school,
    finanzamt: r.finanzamt,
    amtsgericht: r.amtsgericht,
  }
}

/**
 * Address → AreaInfo. Our own table first; on a miss, one request to the city's
 * address service, cached for everyone after. Nothing about the caller is stored.
 */
export async function resolveAddress(street: string, number: string): Promise<AreaInfo | null> {
  const where = and(sql`lower(${addresses.street}) = lower(${street})`, sql`lower(${addresses.number}) = lower(${number})`)
  const hit = await db().select().from(addresses).where(where).limit(1)
  if (hit[0]) return toAreaInfo(hit[0])

  const url = `${HH_API}/gages_vereinfacht/collections/hauskoordinaten/items?f=json&limit=5&strassenname=${encodeURIComponent(street)}&hausnummer=${encodeURIComponent(number)}`
  const fc = await fetchJson<{ features: Feature<HouseProps>[] }>(url)
  if (!fc.features?.length) return null
  await upsertHouses(fc.features)
  const again = await db().select().from(addresses).where(where).limit(1)
  return again[0] ? toAreaInfo(again[0]) : null
}

/** Street suggestions for the onboarding search box. */
export async function suggestStreets(q: string, limit = 8): Promise<{ name: string; label: string | null }[]> {
  const term = q.trim()
  if (term.length < 2) return []
  const rows = await db()
    .selectDistinctOn([streets.name], { name: streets.name, label: streets.label })
    .from(streets)
    .where(sql`lower(${streets.name}) like ${term.toLowerCase().replace(/[%_]/g, "") + "%"}`)
    .orderBy(streets.name)
    .limit(limit)
  return rows
}

/** Which Bezirk a point is in (null outside Hamburg or before the polygons are loaded). */
export async function bezirkAt(lat: number, lon: number): Promise<string | null> {
  const rows = await db()
    .select({ name: bezirke.name })
    .from(bezirke)
    .where(sql`ST_Contains(${bezirke.geom}, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326))`)
    .limit(1)
  return rows[0]?.name ?? null
}

export async function hasBezirke(): Promise<boolean> {
  const rows = await db().select({ n: sql<number>`count(*)::int` }).from(bezirke)
  return (rows[0]?.n ?? 0) > 0
}

const DAY = 24 * 3600 * 1000
const EMPTY_RETRY = 5 * 60 * 1000
let index: { at: number; ttl: number; match: Promise<ReturnType<typeof streetMatcher>> } | null = null

/**
 * The street matcher for council papers, built from the register and kept for a day per server
 * instance (~9,400 names). Before the register has points it matches nothing (size 0); that
 * empty state is only kept for a few minutes, so pins appear soon after the points are loaded.
 */
/** Is this the exact name of a street in the city's register? */
export async function isStreet(name: string): Promise<boolean> {
  const rows = await db().select({ id: streets.id }).from(streets).where(sql`lower(${streets.name}) = lower(${name}) and ${streets.name} = ${name}`).limit(1)
  return rows.length > 0
}

/** The register's streets with a point (~9,400 rows), for a matcher; the app shares them between visitors. */
export async function streetPoints(): Promise<StreetPoint[]> {
  const rows = await db()
    .select({ name: streets.name, lat: streets.lat, lon: streets.lon, bezirk: streets.bezirk })
    .from(streets)
    .where(sql`${streets.lat} is not null and ${streets.lon} is not null`)
  return rows as StreetPoint[]
}

export function streetIndex(): Promise<ReturnType<typeof streetMatcher>> {
  if (index && Date.now() - index.at < index.ttl) return index.match
  const entry: NonNullable<typeof index> = { at: Date.now(), ttl: DAY, match: Promise.resolve(streetMatcher([])) }
  entry.match = db()
    .select({ name: streets.name, lat: streets.lat, lon: streets.lon, bezirk: streets.bezirk })
    .from(streets)
    .where(sql`${streets.lat} is not null and ${streets.lon} is not null`)
    .then((rows) => {
      const m = streetMatcher(rows as StreetPoint[])
      if (m.size === 0) entry.ttl = EMPTY_RETRY
      return m
    })
  entry.match.catch(() => (index = null))
  index = entry
  return entry.match
}

export { addresses, bezirke, streets } from "./schema"
export { streetMatcher, type StreetHit, type StreetPoint } from "./street-match"
