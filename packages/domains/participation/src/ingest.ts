import { sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { fetchJson, type Feature } from "@workspace/db/http"
import { track } from "@workspace/db/ops"

import { surveys } from "./schema"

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
