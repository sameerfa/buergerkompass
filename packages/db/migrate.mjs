// Applies SQL migrations from ./drizzle. Runs before `next build` on Vercel, so a
// deploy always has the schema it expects. Without DATABASE_URL it skips (local UI work).
import { fileURLToPath } from "node:url"
import { drizzle } from "drizzle-orm/postgres-js"
import { migrate } from "drizzle-orm/postgres-js/migrator"
import postgres from "postgres"

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.log("[db] DATABASE_URL not set, skipping migrations")
  process.exit(0)
}
// Preview deploys (every PR) share the production database, so a migration from an unmerged PR
// would change the live schema. Only production migrates. With a database of their own per preview
// (Neon preview branches), set MIGRATE_PREVIEW=1 for the preview environment.
if (process.env.VERCEL_ENV === "preview" && process.env.MIGRATE_PREVIEW !== "1") {
  console.log("[db] preview deploy: skipping migrations (they run when main deploys)")
  process.exit(0)
}
const client = postgres(url, { max: 1, onnotice: () => {} })
await migrate(drizzle(client), {
  migrationsFolder: fileURLToPath(new URL("./drizzle", import.meta.url)),
})
await client.end()
console.log("[db] migrations applied")
