import { and, eq, sql } from "drizzle-orm"
import { db } from "@workspace/db"
import { checkMatter, DECISION_DRAFT_VERSION, hasDrafts, lastDraftError } from "@workspace/drafts"

import { draftFor } from "./ingest"
import { shownResult } from "./filters"
import { draftEvals, papers, results } from "./schema"

/**
 * Test set for the Bürgerschaft prompt: real decisions of November 2026. Runs once per prompt
 * version at /api/eval/buergerschaft. It also shows whether our server can load papers from
 * ParlDok at all (papers by status), since the AI writes nothing without the paper's text.
 */
type Field = "title" | "about" | "forYou" | "next"
type Expect = Partial<Record<Field, { must?: string[]; mustNot?: string[] } | null>> & { places?: string[] }
const TESTSET: { id: string; name: string; expect: Expect }[] = [
  {
    id: "23/5967",
    name: "Kampnagel: angenommen, Bitte an den Senat",
    expect: { title: { must: ["Kampnagel"] }, forYou: { must: ["Waldbühne|Avant-Garten|Wagenburg|Migrantpolitan"] }, next: { must: ["Senat"], mustNot: ["Gesetz(?! ist)"] }, places: ["Winterhude"] },
  },
  {
    id: "23/5974",
    name: "S4 und Bahnsanierung: angenommen, in Teilen abgestimmt",
    expect: { title: { must: ["S4|Bahn|Strecke"] }, next: { must: ["Bundesverkehrsministerium|Deutsche Bahn|Bahn"], mustNot: ["Entscheiden müssen die"] } },
  },
  { id: "23/5380", name: "Köhlbrand-Notbrücke: abgelehnt", expect: { title: { must: ["Köhlbrand"] }, about: { must: ["Brücke"], mustNot: ["wird gebaut|soll gebaut"] }, forYou: null, next: null } },
  { id: "23/5952", name: "Integrationszentren: abgelehnt", expect: { forYou: null, next: null, about: { must: ["Integrationszentr"] } } },
  { id: "23/5655", name: "Zweitwohnungsteuer: Gesetz beschlossen", expect: { title: { must: ["Zweitwohnung"] } } },
  { id: "23/5957", name: "Soziale Gruppenarbeit: im Ausschuss", expect: { next: null, forYou: { mustNot: ["(?<!\\p{L})(wird|werden) (?!.*würde)"] } } },
]

async function runOne(c: (typeof TESTSET)[number]) {
  const [p] = await db().select().from(papers).where(eq(papers.id, c.id))
  if (!p) return { ...c, draft: null, misses: ["Papier nie geladen"] }
  if (p.status !== "ok") return { ...c, draft: null, misses: [`Papier nicht lesbar (Status ${p.status}${p.error ? `: ${p.error}` : ""})`] }
  const d = await draftFor(p)
  if (d === "nothing") {
    const rows = await db().select({ kind: results.kind }).from(results).where(and(eq(results.drucksache, c.id), shownResult))
    const why = [
      rows.length ? null : "kein angezeigtes Ergebnis im Protokoll",
      p.petitum ? null : `kein Petitum gefunden; Textende: „${(p.reasons ?? "").slice(-200).replace(/\s+/g, " ")}“`,
    ].filter(Boolean)
    return { ...c, draft: null, misses: why.length ? (why as string[]) : ["kein Ergebnis oder kein Petitum"] }
  }
  if (!d) return { ...c, draft: null, misses: ["kein Entwurf"] }
  const misses: string[] = []
  const texts = { title: d.short.de, about: d.about.de, forYou: d.forYou?.de ?? null, next: d.next?.de ?? null }
  const checks = checkMatter({ ...texts, badge: "x" })
  delete checks.badge
  for (const [f, w] of Object.entries(checks)) misses.push(`${f}: ${w!.join("; ")}`)
  for (const f of ["title", "about", "forYou", "next"] as Field[]) {
    const e = c.expect[f]
    const v = texts[f]
    if (e === null) {
      if (v) misses.push(`${f}: sollte leer sein`)
      continue
    }
    if (!e) continue
    for (const pat of e.must ?? []) if (!v || !new RegExp(pat, "iu").test(v)) misses.push(`${f}: fehlt /${pat}/`)
    for (const pat of e.mustNot ?? []) if (v && new RegExp(pat, "iu").test(v)) misses.push(`${f}: enthält /${pat}/`)
  }
  for (const pl of c.expect.places ?? []) if (!d.places.includes(pl)) misses.push(`places: fehlt ${pl}`)
  for (const part of d.parts) if (/Ziffer/.test(part.text.de)) misses.push(`parts: „Ziffer“ in ${part.label}`)
  return { ...c, draft: d, misses }
}

export async function evalDecisions(): Promise<{ version: number; status: string; results?: unknown }> {
  const v = DECISION_DRAFT_VERSION
  const [row] = await db().select().from(draftEvals).where(eq(draftEvals.version, v))
  const allFailed = (row?.results as { results?: { draft: unknown }[] } | null)?.results?.every((r) => !r.draft)
  // Cases that could not run yet (paper not loaded) say nothing about the prompt: run again after an hour.
  const waiting = (row?.results as { results?: { misses: string[] }[] } | null)?.results?.some((r) => r.misses.some((m) => /nie geladen|nicht lesbar|kein Ergebnis|kein Petitum|kein angezeigtes/.test(m)))
  const stale = row?.finishedAt ? Date.now() - row.finishedAt.getTime() > 60 * 60_000 : true
  if (row?.status === "done" && !allFailed && !(waiting && stale)) return { version: v, status: "done", results: row.results }
  if (row?.status === "running" && Date.now() - row.startedAt.getTime() < 10 * 60_000) return { version: v, status: "running" }
  await db().insert(draftEvals).values({ version: v, status: "running", startedAt: new Date() }).onConflictDoUpdate({ target: draftEvals.version, set: { status: "running", startedAt: new Date() } })
  const results = await Promise.all(TESTSET.map(runOne))
  const byStatus = await db().select({ status: papers.status, n: sql<number>`count(*)::int` }).from(papers).groupBy(papers.status)
  const summary = {
    hasKey: hasDrafts(),
    lastError: lastDraftError,
    parldok: Object.fromEntries(byStatus.map((r) => [r.status, r.n])),
    cases: results.length,
    passed: results.filter((r) => !r.misses.length).length,
    results,
  }
  await db().update(draftEvals).set({ status: "done", results: summary, finishedAt: new Date() }).where(eq(draftEvals.version, v))
  return { version: v, status: "done", results: summary }
}
