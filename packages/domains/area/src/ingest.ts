import { sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { HH_API, ogcFeatures, type Feature } from "@workspace/db/http"
import { isStale, track } from "@workspace/db/ops"
import { BEZIRKE } from "@workspace/shared-kernel"

import { upsertHouses, type HouseProps } from "./index"
import { bezirkOfOrtsteil } from "./street-match"
import { bezirke, streets } from "./schema"

const MONTH = 30 * 24 * 3600 * 1000

/** Street register, ~9,400 rows. Monthly is plenty; right away if no street has its point yet (first run after adding them). */
export async function ingestStreets(force = false) {
  const withPoint = await db().select({ id: streets.id }).from(streets).where(sql`${streets.lat} is not null`).limit(1)
  if (!force && withPoint.length > 0 && !(await isStale("area:streets", MONTH))) return { id: "area:streets", ok: true, skipped: true }
  return track("area:streets", async () => {
    let n = 0
    type P = { strname?: string; geographicidentifier?: string }
    for await (const page of ogcFeatures<P>(`${HH_API}/gages_vereinfacht/collections/strassen/items?f=json&limit=1000`)) {
      const rows = page
        .filter((f) => f.properties.strname)
        .map((f) => {
          const c = f.geometry?.type === "Point" ? (f.geometry.coordinates as [number, number]) : null
          return {
            id: String(f.id),
            name: f.properties.strname as string,
            label: f.properties.geographicidentifier ?? null,
            lat: c ? c[1] : null,
            lon: c ? c[0] : null,
            bezirk: bezirkOfOrtsteil(f.properties.geographicidentifier, BEZIRKE),
          }
        })
      if (rows.length) {
        await db()
          .insert(streets)
          .values(rows)
          .onConflictDoUpdate({
            target: streets.id,
            set: { name: sql`excluded.name`, label: sql`excluded.label`, lat: sql`excluded.lat`, lon: sql`excluded.lon`, bezirk: sql`excluded.bezirk` },
          })
      }
      n += rows.length
    }
    return n
  })
}

/** Bezirk polygons, 7 rows. The property holding the name isn't documented, so take the first value that is a Bezirk name. */
export async function ingestBezirke(force = false) {
  if (!force && !(await isStale("area:bezirke", 12 * MONTH))) return { id: "area:bezirke", ok: true, skipped: true }
  return track("area:bezirke", async () => {
    let n = 0
    for await (const page of ogcFeatures(`${HH_API}/verwaltungsgrenzen/collections/bezirke/items?f=json&limit=20`)) {
      for (const f of page) {
        const name = Object.values(f.properties).find(
          (v): v is string => typeof v === "string" && (BEZIRKE as readonly string[]).includes(v)
        )
        if (!name || !f.geometry) continue
        const gj = JSON.stringify(f.geometry)
        await db()
          .insert(bezirke)
          .values({ name, geom: sql`ST_Multi(ST_SetSRID(ST_GeomFromGeoJSON(${gj}), 4326))` as unknown as string })
          .onConflictDoUpdate({ target: bezirke.name, set: { geom: sql`excluded.geom` } })
        n++
      }
    }
    if (n === 0) throw new Error("no Bezirk polygons recognised")
    return n
  })
}

/**
 * Optional bulk import of all house coordinates (a few hundred thousand rows, large download).
 * Not part of the daily tick: run once from a laptop with `pnpm --filter @workspace/area import:addresses`.
 * Without it, addresses are cached one by one on first lookup.
 */
export async function importAllAddresses(log: (msg: string) => void = console.log) {
  let n = 0
  for await (const page of ogcFeatures<HouseProps>(
    `${HH_API}/gages_vereinfacht/collections/hauskoordinaten/items?f=json&limit=5000`,
    1000
  )) {
    n += await upsertHouses(page as Feature<HouseProps>[])
    log(`[area] ${n} addresses`)
  }
  return n
}
