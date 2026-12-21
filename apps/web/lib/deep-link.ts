// What the address bar says is open (?blatt=… / ?quelle=…), written so it can be read back: a reloaded or shared
// link reopens the same sheet. Pure, so it can be tested.
import type { Ref } from "@workspace/shared-kernel"

const DOMAINS: Ref["domain"][] = ["projects", "decisions", "parliament", "participation", "representation", "funding"]
const BVHH = /^https:\/\/bv-hh\.de\/([a-z-]+)\/documents\/([^/?#]+)$/

export type Opened = { kind: "blatt" | "quelle"; ref?: Ref; url?: string }

/**
 * A ref as "<domain>/<id>", short where it can be: a district paper "https://bv-hh.de/hamburg-nord/documents/x"
 * becomes "decisions/hamburg-nord/x"; everything else keeps its id ("parliament/23/5967", "projects/bs:123").
 * A plain link is "link/<the URL>".
 */
export function encodeOpened(target: Ref | string): string {
  if (typeof target === "string") return `link/${target}`
  const m = target.domain === "decisions" ? target.id.match(BVHH) : null
  return m ? `decisions/${m[1]}/${m[2]}` : `${target.domain}/${target.id}`
}

/** The reverse of encodeOpened; null for anything else (an old or hand-made link), which then opens nothing. */
export function decodeOpened(kind: Opened["kind"], value: string | null): Opened | null {
  if (!value) return null
  const cut = value.indexOf("/")
  if (cut < 1) return null
  const head = value.slice(0, cut)
  const rest = value.slice(cut + 1).slice(0, 1000)
  if (!rest) return null
  if (head === "link") return /^https:\/\//.test(rest) ? { kind, url: rest } : null
  if (!(DOMAINS as string[]).includes(head)) return null
  const domain = head as Ref["domain"]
  if (domain === "decisions" && !/^https?:\/\//.test(rest)) {
    const [bezirk, doc] = [rest.slice(0, rest.indexOf("/")), rest.slice(rest.indexOf("/") + 1)]
    if (!/^[a-z-]+$/.test(bezirk) || !doc || doc.includes("/")) return null
    return { kind, ref: { domain, id: `https://bv-hh.de/${bezirk}/documents/${doc}` } }
  }
  return { kind, ref: { domain, id: rest } }
}

/** What the current address names, sheet first. */
export function openedIn(search: string): Opened | null {
  const q = new URLSearchParams(search)
  return decodeOpened("blatt", q.get("blatt")) ?? decodeOpened("quelle", q.get("quelle"))
}
