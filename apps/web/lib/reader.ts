// The in-app reader (bottom sheet): which links it may fetch, and which part of a long text it shows.
// Pure, so it can be tested.

/**
 * Sites the reader may fetch for a plain link (/api/source?url=). Every site the app links to as a source:
 * the city, councils, Bürgerschaft, laws, the party programmes. Anything else is never fetched; the reader
 * then only offers "Im Browser öffnen". Subdomains count (www., dokumente., nord.spd-hamburg.de …).
 */
export const READER_HOSTS = [
  "hamburg.de",
  "beteiligung.hamburg",
  "bv-hh.de",
  "buergerschaft-hh.de",
  "hamburgische-buergerschaft.de",
  "wahlen-hamburg.de",
  "haushalt.digital",
  "uni-hamburg.de",
  "uvp-verbund.de",
  "diplanung.de",
  "gesetze-im-internet.de",
  "abgeordnetenwatch.de",
  "bpb.de",
  "kas.de",
  "mehr-demokratie.de",
  "anwalt24.de",
  "wikipedia.org",
  "spd-hamburg.de",
  "cduhamburg.de",
  "gruene-hamburg.de",
  "gruene-mitte.com",
  "gruene-eimsbuettel.de",
  "gruene-wandsbek.de",
  "die-linke-hh.de",
  "die-linke-hamburg-mitte.de",
  "afd-hamburg.de",
  "afd-eimsbuettel.de",
  "afd-fraktion-harburg.de",
  "luewu.de",
  "vetorecht.de",
]

/** https only, a listed site, no port or login in the URL. */
export function readerAllowed(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (u.protocol !== "https:" || u.port || u.username || u.password) return false
    const h = u.hostname.toLowerCase()
    return READER_HOSTS.some((s) => h === s || h.endsWith(`.${s}`))
  } catch {
    return false
  }
}

/** How much text one answer carries; the rest is a tap on "Im Browser öffnen" away. */
export const WINDOW_CHARS = 15_000
/** Page break in stored PDF text. */
export const PAGE_BREAK = "\f"

/** PDF page text: hard-wrapped lines joined into paragraphs, a new one after a sentence that ends a line. */
export function pdfParagraphs(page: string): string {
  const lines = page.split(/\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
  const out: string[] = []
  for (const l of lines) {
    const prev = out[out.length - 1]
    if (prev !== undefined && !/[.:!?)]$/.test(prev)) out[out.length - 1] = prev.endsWith("-") ? `${prev.slice(0, -1)}${l}` : `${prev} ${l}`
    else out.push(l)
  }
  return out.join("\n")
}

/**
 * The part of a stored text to show: from PDF page `page` (as in "#page=12"), else from the first mention of
 * `focus` (a Drucksache in the minutes), else from the start. PDF pages get a "## Seite N" heading.
 */
export function windowOf(text: string, opts: { page?: number; focus?: string } = {}): { text: string; from: number | null } {
  if (text.includes(PAGE_BREAK)) {
    const pages = text.split(PAGE_BREAK)
    let start = opts.page && opts.page >= 1 && opts.page <= pages.length ? opts.page - 1 : -1
    if (start < 0 && opts.focus) start = pages.findIndex((p) => p.includes(opts.focus!))
    const first = Math.max(0, start)
    let out = ""
    for (let i = first; i < pages.length && out.length < WINDOW_CHARS; i++) {
      const body = pages[i]!.trim()
      if (body) out += `## Seite ${i + 1}\n${body}\n`
    }
    return { text: out.slice(0, WINDOW_CHARS).trim(), from: start >= 0 ? first + 1 : null }
  }
  const at = opts.focus ? text.indexOf(opts.focus) : -1
  const from = at > 0 ? text.lastIndexOf("\n", at) + 1 : 0
  return { text: text.slice(from, from + WINDOW_CHARS), from: null }
}

/** "#page=12" → 12. */
export function pageOf(url: string): number | undefined {
  const m = url.match(/#page=(\d{1,4})/)
  return m ? Number(m[1]) : undefined
}
