"use client"

import { pageview } from "@vercel/analytics"
import type { Ref } from "@workspace/shared-kernel"

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80) || "x"

/**
 * A short, readable id for the statistics, never a full URL:
 * "https://bv-hh.de/hamburg-mitte/documents/123" → "hamburg-mitte-123", "23/6017" → "23-6017", "bs:4711" → "bs-4711",
 * "protocol:https://…/33-vorl-beschlussprotokoll-data.pdf|23/5967" → "protokoll-33-vorl-beschlussprotokoll-data-23-5967".
 */
export function refSlug(id: string): string {
  let s = id
  if (s.startsWith("protocol:")) {
    const [file, drs] = s.slice(9).split("|")
    s = `protokoll-${(file!.split("?")[0]!.split("/").pop() ?? "").replace(/\.pdf$/i, "")}${drs ? `-${drs}` : ""}`
  } else if (/^https?:\/\//.test(s)) {
    try {
      s = new URL(s).pathname.replace(/\/documents\//, "/")
    } catch {
      // not a URL after all: slug it as it is
    }
  }
  return slug(s)
}

/** "https://www.hamburg.de/politik/bezirke/altona" → site "hamburg-de", page "politik-bezirke-altona" (no query, no hash). */
export function linkSlug(url: string): { site: string; page: string } {
  try {
    const u = new URL(url)
    return { site: slug(u.hostname.replace(/^www\./, "")), page: slug(u.pathname) }
  } catch {
    return { site: "x", page: slug(url) }
  }
}

// What is open is also shown in the address bar (?blatt=… or ?quelle=…), so Back closes it and the link
// says what you're looking at. One history entry per opened sheet; switching inside it replaces that entry.
const KEYS = ["blatt", "quelle"] as const
let pushed = false

function showInUrl(key: (typeof KEYS)[number], value: string) {
  if (typeof window === "undefined") return
  const u = new URL(window.location.href)
  for (const k of KEYS) u.searchParams.delete(k)
  u.searchParams.set(key, value)
  if (pushed) window.history.replaceState(null, "", u)
  else {
    window.history.pushState(null, "", u)
    pushed = true
  }
}

/** The app closed the sheet (X, swipe): drop its history entry. */
export function leaveUrl() {
  if (!pushed) return
  pushed = false
  window.history.back()
}

/** True while the address bar names an open sheet or source. False after Back: then the sheet should close. */
export function sheetInUrl(): boolean {
  const q = new URLSearchParams(window.location.search)
  if (KEYS.some((k) => q.has(k))) return true
  pushed = false
  return false
}

/** A reload or shared link with ?blatt= opens nothing: drop the stale parameter. */
export function clearStaleUrl() {
  const u = new URL(window.location.href)
  if (!KEYS.some((k) => u.searchParams.has(k))) return
  for (const k of KEYS) u.searchParams.delete(k)
  window.history.replaceState(null, "", u)
}

/**
 * Bottom sheets and the sources opened in them count as pages of their own in Vercel Web Analytics:
 * "/blatt/decisions/hamburg-mitte-123" for a sheet, "/quelle/parliament/23-6017" for a source by ref,
 * "/quelle/link/hamburg-de/<page>" for any other link read in the app. Paths, because Vercel's dashboard
 * only reports paths and routes (our beforeSend also drops every query string). The same path goes into
 * the address bar as ?blatt= / ?quelle=.
 */
export function trackView(kind: "blatt" | "quelle", target: Ref | string) {
  const { path, route } = pathOf(kind, target)
  pageview({ route, path })
  showInUrl(kind, path.slice(kind.length + 2))
}

/** Back from a source to its sheet: the address bar names the sheet again, without counting it twice. */
export function showSheetInUrl(ref: Ref) {
  showInUrl("blatt", pathOf("blatt", ref).path.slice("blatt".length + 2))
}

function pathOf(kind: "blatt" | "quelle", target: Ref | string): { path: string; route: string } {
  if (typeof target === "string") {
    const { site, page } = linkSlug(target)
    return { route: `/${kind}/link/${site}/[page]`, path: `/${kind}/link/${site}/${page}` }
  }
  return { route: `/${kind}/${target.domain}/[id]`, path: `/${kind}/${target.domain}/${refSlug(target.id)}` }
}

/** Leaving the app on purpose ("Im Browser öffnen", "Mitmachen", a long-press or Cmd-click): "/raus/<site>/<page>". */
export function trackOut(url: string) {
  const { site, page } = linkSlug(url)
  pageview({ route: `/raus/${site}/[page]`, path: `/raus/${site}/${page}` })
}
