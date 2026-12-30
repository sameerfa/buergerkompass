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
    return sameHost(u.hostname.toLowerCase(), READER_HOSTS)
  } catch {
    return false
  }
}

/** The city, the councils and the parliament: the only sites whose pages get an AI summary when the browser names the link. */
const SUMMARY_HOSTS = ["hamburg.de", "bv-hh.de", "buergerschaft-hh.de", "hamburgische-buergerschaft.de"]

const sameHost = (h: string, sites: readonly string[]) => sites.some((s) => h === s || h.endsWith(`.${s}`))
const bare = (url: string) => url.split("#")[0]!.replace(/\/$/, "")

/**
 * May this page get an AI summary? Never a party programme, wherever it is hosted: we don't put words in a party's
 * mouth. A link the browser names must be on an official site and carry no query, so nobody can make up endless new
 * addresses that each cost a model call. A link we stored with an item (`stored`) comes from official data.
 */
export function summaryAllowed(url: string, opts: { stored: boolean; programmes: readonly string[] }): boolean {
  if (opts.programmes.some((p) => bare(p) === bare(url))) return false
  if (opts.stored) return true
  const u = new URL(url)
  return !u.search && sameHost(u.hostname.toLowerCase(), SUMMARY_HOSTS)
}

/** A public web address: a real domain name, no IP address, port or login. Official links may still be plain http. */
export function publicSite(raw: string): boolean {
  try {
    const u = new URL(raw)
    if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) return false
    return /^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname) && !/\.(local|localhost|internal)$/i.test(u.hostname)
  } catch {
    return false
  }
}

const MAX_HOPS = 5

/** Fetches a page and follows its redirects one by one, so every address on the way passes `allowed`, not just the first. */
export async function fetchChecked(url: string, allowed: (url: string) => boolean, get: (url: string) => Promise<Response>): Promise<Response> {
  let at = url
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    if (!allowed(at)) throw new Error("redirected to a site that is not allowed")
    const res = await get(at)
    const to = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null
    if (!to) return res
    at = new URL(to, at).href
  }
  throw new Error("too many redirects")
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
