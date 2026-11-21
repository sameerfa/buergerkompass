import { customType } from "drizzle-orm/pg-core"
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js"
import postgres from "postgres"

export { sql } from "drizzle-orm"

let instance: PostgresJsDatabase | undefined

/**
 * One small pool per serverless instance. Use Neon's *pooled* connection string
 * (host contains "-pooler"); prepared statements are off because PgBouncer runs in
 * transaction mode.
 */
export function db(): PostgresJsDatabase {
  if (!instance) {
    const url = process.env.DATABASE_URL
    if (!url) throw new Error("DATABASE_URL is not set (see .env.example)")
    instance = drizzle(postgres(url, { prepare: false, max: 3, idle_timeout: 20 }))
  }
  return instance
}

export function hasDatabase(): boolean {
  return Boolean(process.env.DATABASE_URL)
}

/** PostGIS geometry in WGS84. Written with ST_GeomFromGeoJSON, read with ST_AsGeoJSON. */
export const geometry = customType<{ data: string; driverData: string }>({
  dataType() {
    return "geometry(Geometry, 4326)"
  },
})
