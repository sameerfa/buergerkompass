import "server-only"

import { and, eq, gt, isNotNull, sql } from "drizzle-orm"
import { parse } from "node-html-parser"
import { db } from "@workspace/db"
import { fetchWithRetry } from "@workspace/db/http"
import { sourceCache } from "@workspace/db/ops"
import { draftSourceSummary } from "@workspace/drafts"
import { papers, programmeUrls } from "@workspace/decisions"
import { parldokUrl, pdfPages, protocols } from "@workspace/parliament"
import { channelsFor, guide, hearings, surveys } from "@workspace/participation"
import { items } from "@workspace/projects"
import { mandates, PARTIES } from "@workspace/representation"
import { BEZIRKE, type Localized, type Ref } from "@workspace/shared-kernel"

import { QUIZ } from "@/lib/quiz"
import { fetchChecked, PAGE_BREAK, pageOf, pdfParagraphs, publicSite, readerAllowed, summaryAllowed, windowOf } from "@/lib/reader"

const WEEK = 7 * 24 * 3600 * 1000

/**
 * The official link we stored for an item. The client only names the item; it can never make us fetch
 * an arbitrary URL.
 */
export async function officialUrlFor(ref: Ref): Promise<string | null> {
  if (ref.domain === "projects") {
    const r = await db().select({ link: items.link }).from(items).where(eq(items.id, ref.id))
    return r[0]?.link ?? null
  }
  if (ref.domain === "decisions") {
    const r = await db().select({ id: papers.id }).from(papers).where(eq(papers.id, ref.id))
    return r[0]?.id ?? null
  }
  if (ref.domain === "parliament") {
    // Minutes of a Bürgerschaft sitting (a step of a decision's timeline): only a protocol we have stored.
    if (ref.id.startsWith("protocol:")) {
      const r = await db().select({ id: protocols.id }).from(protocols).where(eq(protocols.id, ref.id.slice(9).split("|")[0]!))
      return r[0]?.id ?? null
    }
    return /^\d{2}\/\d{1,5}$/.test(ref.id) ? parldokUrl(ref.id) : null
  }
  if (ref.domain === "participation") {
    if (ref.id.startsWith("dipas:")) {
      const r = await db().select({ link: surveys.link }).from(surveys).where(eq(surveys.id, ref.id.slice(6)))
      return r[0]?.link ?? null
    }
    // The source of a quiz question (Verstehen), from our own catalogue.
    if (ref.id.startsWith("quiz:")) return QUIZ.find((q) => q.id === ref.id.slice(5))?.source.url ?? null
    if (ref.id.startsWith("volk:")) return "https://www.hamburg.de/politik-und-verwaltung/behoerden/behoerde-fuer-inneres-und-sport/volksabstimmungen-102484"
    if (ref.id.startsWith("guide:")) return guide("Hamburg-Mitte").find((g) => g.view.ref.id === ref.id)?.view.officialLink?.url ?? null
    if (ref.id.startsWith("diplan:") || ref.id.startsWith("uvp:") || ref.id.startsWith("anzeiger:")) {
      const r = await db().select({ link: hearings.link }).from(hearings).where(eq(hearings.id, ref.id))
      return r[0]?.link ?? null
    }
    for (const b of BEZIRKE) {
      const hit = channelsFor(b, "Hamm").find((c) => c.view.ref.id === ref.id)
      if (hit?.view.officialLink) return hit.view.officialLink.url
    }
    return null
  }
  if (ref.domain === "representation") {
    const r = await db().select({ url: mandates.profileUrl }).from(mandates).where(eq(mandates.id, ref.id))
    return r[0]?.url ?? null
  }
  return null
}

/** Main text of an HTML page: headings, paragraphs, list items; no menus, scripts or footers. */
export function readableText(html: string): { title: string; text: string } {
  const root = parse(html)
  const title = (root.querySelector("h1")?.text ?? root.querySelector("title")?.text ?? "").replace(/\s+/g, " ").trim()
  root
    .querySelectorAll("script, style, noscript, nav, header, footer, aside, form, button, svg, iframe, [aria-hidden=true], .navigation, .breadcrumb, .cookie, #cookie-banner")
    .forEach((e) => e.remove())
  const main = root.querySelector("main") ?? root.querySelector("article") ?? root.querySelector("#content") ?? root.querySelector("body") ?? root
  const parts: string[] = []
  for (const el of main.querySelectorAll("h1, h2, h3, h4, p, li, dt, dd, td")) {
    const t = el.text.replace(/\s+/g, " ").trim()
    if (t.length < 3) continue
    if (parts[parts.length - 1] === t) continue
    parts.push(/^H\d$/.test(el.tagName) ? `## ${t}` : t)
  }
  return { title, text: parts.join("\n").slice(0, STORE_CHARS) }
}

export type SourceView = {
  url: string
  title: string | null
  summary: Localized | null
  text: string | null
  status: "ok" | "pdf" | "unavailable"
  /** DIPAS and bpb content is CC BY-NC-ND: shown as published, never summarised. */
  verbatimOnly: boolean
}

/** Stored text per source: whole PDFs (minutes run to hundreds of pages), so the reader can open at any page. */
const STORE_CHARS = 400_000
const PDF_MAX_BYTES = 25 * 1024 * 1024

/** New AI summaries per day, over all visitors. All sources opened in the first five weeks were 25, so real use stays far below. */
const SUMMARIES_PER_DAY = 100
const DAY = 24 * 3600 * 1000

async function summariesLeft(): Promise<boolean> {
  const [r] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(sourceCache)
    .where(and(isNotNull(sourceCache.summary), gt(sourceCache.fetchedAt, new Date(Date.now() - DAY))))
  return (r?.n ?? 0) < SUMMARIES_PER_DAY
}

const PROGRAMMES = [...programmeUrls(), ...Object.values(PARTIES.programmes).map((p) => p.url)]

/**
 * One source, readable in the sheet. `url` may carry "#page=N" (programmes): the reader starts at that page.
 * `focus`: text to start at, e.g. the Drucksache in a session's minutes. Fetched once a week per URL.
 * `stored`: the link comes from our own data (an item's official page), not from the browser.
 */
export async function sourceView(url: string, opts: { focus?: string; stored?: boolean } = {}): Promise<SourceView> {
  const page = pageOf(url)
  const key = url.split("#")[0]!
  // CC BY-NC-ND sources (DIPAS, bpb): shown as published, never summarised (that would be an adaptation).
  const verbatimOnly = /(^|\.)(beteiligung\.hamburg|bpb\.de)$/.test(new URL(key).hostname)
  const maySummarise = !verbatimOnly && summaryAllowed(key, { stored: Boolean(opts.stored), programmes: PROGRAMMES })
  const shown = (v: Omit<SourceView, "url" | "verbatimOnly">): SourceView => ({
    ...v,
    url,
    text: v.text ? windowOf(v.text, { page, focus: opts.focus }).text : null,
    summary: maySummarise ? v.summary : null,
    verbatimOnly,
  })

  const cached = await db().select().from(sourceCache).where(eq(sourceCache.url, key))
  const c = cached[0]
  // A PDF stored before PDFs became readable (status "pdf", no text) is read again.
  const fresh = c && Date.now() - c.fetchedAt.getTime() < WEEK && !(c.status === "pdf" && !c.text)
  if (c && fresh) return shown({ title: c.title, summary: c.summary ?? null, text: c.text, status: c.status as SourceView["status"] })

  let view: Omit<SourceView, "url" | "verbatimOnly">
  let fetchedAt = new Date()
  try {
    const res = await fetchChecked(key, opts.stored ? publicSite : readerAllowed, (u) =>
      fetchWithRetry(u, { headers: { accept: "text/html,application/pdf" }, redirect: "manual" }, 1, 15_000)
    )
    if (!res.ok) throw new Error(String(res.status))
    const type = res.headers.get("content-type") ?? ""
    if (type.includes("pdf") || /\.pdf($|\?)/i.test(key)) {
      // PDFs (Drucksachen, minutes, programmes) as text, page by page. No AI summary: too long, and the
      // reader opens at the page or item that matters.
      const size = Number(res.headers.get("content-length") ?? 0)
      const buf = size > PDF_MAX_BYTES ? null : new Uint8Array(await res.arrayBuffer())
      const pages = buf && buf.byteLength <= PDF_MAX_BYTES ? (await pdfPages(buf)).map(pdfParagraphs) : []
      const text = pages.join(PAGE_BREAK).slice(0, STORE_CHARS)
      view = text.replace(/\s/g, "").length > 50 ? { title: null, summary: null, text, status: "ok" } : { title: null, summary: null, text: null, status: "pdf" }
    } else {
      const { title, text } = readableText(await res.text())
      const wanted = maySummarise && text.length > 200
      const left = wanted && (await summariesLeft())
      // Today's limit is used up: show the text now and read the page again tomorrow instead of next week.
      if (wanted && !left) fetchedAt = new Date(Date.now() - WEEK + DAY)
      const summary = left ? await draftSourceSummary({ title, text: text.slice(0, 15_000) }) : null
      view = { title: title || null, summary, text: text || null, status: text ? "ok" : "unavailable" }
    }
  } catch {
    view = { title: null, summary: null, text: null, status: "unavailable" }
  }
  const row = { url: key, title: view.title, text: view.text, summary: view.summary, status: view.status, fetchedAt }
  await db()
    .insert(sourceCache)
    .values(row)
    .onConflictDoUpdate({ target: sourceCache.url, set: row })
    .catch(() => {})
  return shown(view)
}
