// Finds protocol PDFs on the Bürgerschaft's "Protokolle" page. Pure: HTML in, links out.

export const PROTOCOLS_PAGE = "https://www.hamburgische-buergerschaft.de/recherche-info/protokolle"
const ORIGIN = "https://www.hamburgische-buergerschaft.de"
/** Current legislative term (23. Wahlperiode, 2025–2030). */
export const TERM = 23

export type ProtocolLink = { url: string; session: number; sittingOn: string | null }

/**
 * "…/33-vorl-beschlussprotokoll-25112026-data.pdf" and "…/32-vorl-beschlussprotokoll-11-11-2026-data.pdf"
 * → session 33 / 32 and the sitting date. The file names are not uniform, so the date is optional.
 */
export function parseProtocolUrl(url: string): ProtocolLink | null {
  const m = url.match(/\/(\d{1,3})-vorl-beschlussprotokoll-([\d-]+?)-data\.pdf$/i)
  if (!m) return null
  const digits = m[2]!.replace(/-/g, "")
  const d = digits.match(/^(\d{2})(\d{2})(\d{4})$/)
  const sittingOn = d ? `${d[3]}-${d[2]}-${d[1]}` : null
  return { url, session: Number(m[1]), sittingOn }
}

export function findProtocolLinks(html: string): ProtocolLink[] {
  const seen = new Set<string>()
  const out: ProtocolLink[] = []
  for (const m of html.matchAll(/href=["']([^"']*vorl-beschlussprotokoll[^"']*\.pdf)["']/gi)) {
    const url = new URL(m[1]!.replace(/&amp;/g, "&"), ORIGIN).href
    if (seen.has(url)) continue
    seen.add(url)
    const p = parseProtocolUrl(url)
    if (p) out.push(p)
  }
  return out.sort((a, b) => b.session - a.session)
}
