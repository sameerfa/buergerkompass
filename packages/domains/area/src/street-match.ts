/**
 * Finds a Hamburg street named in a council paper's text, so the paper can get a pin.
 * Pure and synchronous: the street list comes from area.streets (the city's street register,
 * one point per street). Wrong here = a pin in the wrong place, so the rules are strict and
 * "no match" is always the safe answer.
 */

export type StreetPoint = { name: string; lat: number; lon: number; bezirk: string | null }
export type StreetHit = StreetPoint & { at: number }

/** Endings that make a name clearly a street, not an everyday word ("Markt", "Ring", "Park"). */
const SUFFIXES = [
  "straße", "weg", "allee", "platz", "damm", "chaussee", "ring", "stieg", "steig", "brücke", "kamp",
  "twiete", "redder", "ufer", "deich", "wall", "gang", "markt", "kai", "koppel", "graben", "höhe",
]
/** A street name made of these words plus one short noun ("Am Markt", "An der Alster") reads like normal text. */
const GLUE = new Set([
  "am", "an", "auf", "im", "in", "bei", "beim", "zum", "zur", "hinter", "vor", "unter", "über", "op", "de", "dem",
  "der", "die", "das", "den", "großer", "große", "kleiner", "kleine", "alte", "alter", "neue", "neuer",
])

/** Lower case, "Str." and "strasse" → "straße", punctuation → spaces, padded for whole-word checks. */
export function normalize(text: string): string {
  return (
    " " +
    text
      .toLowerCase()
      .replace(/strasse/g, "straße")
      .replace(/str\.(?=[\s,;:)]|$)/g, "straße")
      .replace(/[^a-zäöüß0-9-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim() +
    " "
  )
}

/** Only names that can't be confused with ordinary words get matched. */
export function eligible(name: string): boolean {
  if (name.includes(" - ") || name.includes("(") || name.includes("/")) return false
  const n = normalize(name).trim()
  const words = n.split(" ")
  const last = words[words.length - 1] ?? ""
  if (!SUFFIXES.some((s) => last.endsWith(s))) return false
  if (words.length === 1) return n.length >= 8
  const glueOnly = words.slice(0, -1).every((w) => GLUE.has(w))
  return glueOnly ? last.length >= 8 : true
}

/**
 * Builds the matcher once per street list. Returns the street that appears first in the text,
 * restricted to the paper's Bezirk when both are known. A name that exists in several places
 * and can't be told apart by Bezirk is skipped rather than guessed.
 */
export function streetMatcher(streets: StreetPoint[]) {
  // normalized name → every register entry with that name (some names repeat across the city)
  const byName = new Map<string, StreetPoint[]>()
  for (const s of streets) {
    if (!eligible(s.name)) continue
    const key = normalize(s.name).trim()
    const list = byName.get(key)
    if (list) list.push(s)
    else byName.set(key, [s])
  }
  // first word → names starting with it, so each text only checks a handful of candidates
  const byFirst = new Map<string, string[]>()
  for (const key of byName.keys()) {
    const first = key.split(" ")[0]!
    const list = byFirst.get(first)
    if (list) list.push(key)
    else byFirst.set(first, [key])
  }

  function match(text: string | null | undefined, bezirk: string | null): StreetHit | null {
    if (!text) return null
    const norm = normalize(text)
    let best: StreetHit | null = null
    for (const word of new Set(norm.trim().split(" "))) {
      for (const key of byFirst.get(word) ?? []) {
        const at = norm.indexOf(` ${key} `)
        if (at < 0 || (best && at >= best.at)) continue
        const pick = pickOne(byName.get(key)!, bezirk)
        if (pick) best = { ...pick, at }
      }
    }
    return best
  }
  /** How many street names it can find; 0 before the register has its points. */
  return Object.assign(match, { size: byName.size })
}

/**
 * One point for a name. Within the paper's Bezirk; a street known to lie in another Bezirk is
 * a different street of the same name. A long street listed once per Ortsteil gets the middle
 * of its entries; entries far apart are different streets, so no pin.
 */
function pickOne(all: StreetPoint[], bezirk: string | null): StreetPoint | null {
  const pool = bezirk ? all.filter((s) => s.bezirk === bezirk || s.bezirk === null) : all
  const known = bezirk ? pool.filter((s) => s.bezirk === bezirk) : pool
  const use = known.length ? known : pool
  if (use.length === 0) return null
  if (use.length === 1) return use[0]!
  const far = use.some((a) => use.some((b) => km(a, b) > 3))
  if (far) return null
  return {
    name: use[0]!.name,
    bezirk: use[0]!.bezirk,
    lat: use.reduce((s, p) => s + p.lat, 0) / use.length,
    lon: use.reduce((s, p) => s + p.lon, 0) / use.length,
  }
}

/** Rough distance, good enough at Hamburg's latitude. */
function km(a: StreetPoint, b: StreetPoint): number {
  const dy = (a.lat - b.lat) * 111.2
  const dx = (a.lon - b.lon) * 111.2 * Math.cos((a.lat * Math.PI) / 180)
  return Math.hypot(dx, dy)
}

/** Hamburg's Ortsteil numbers start with the Bezirk's number: "(OT 0603)" → 6 → Bergedorf. */
export function bezirkOfOrtsteil(identifier: string | null | undefined, bezirke: readonly string[]): string | null {
  const m = identifier?.match(/\(OT 0?(\d)\d\d\)/)
  return m ? (bezirke[Number(m[1]) - 1] ?? null) : null
}
