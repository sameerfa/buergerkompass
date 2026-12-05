import { defineConfig } from "drizzle-kit"

export default defineConfig({
  dialect: "postgresql",
  schema: ["../domains/*/src/schema.ts", "./src/ops.ts"],
  out: "./drizzle",
  schemaFilter: ["area", "projects", "funding", "decisions", "participation", "representation", "parliament", "ops"],
  extensionsFilters: ["postgis"],
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
})
