// Roadworks from the police traffic reports (Verkehrsmeldungen, geodienste.hamburg.de/wfs_verkehrsinformation).
// Bauweiser lists only the ~150 coordinated, larger construction sites of the city. The many short works that
// close or narrow a street for days or weeks (pipes, cables, cranes) are only in these reports, e.g. the
// closures in the Dorotheenstraße in autumn 2026. Pure: parsing and wording only, so it can be tested.
// Every text here comes from the report itself (no AI); dates go to "Wie lange?", not into the texts.

import type { Localized } from "@workspace/shared-kernel"

export const VERKEHR_WFS = "https://geodienste.hamburg.de/wfs_verkehrsinformation"

export type MeldungProps = {
  id?: string
  status?: string
  description?: string
  art?: string
  art_detail?: string
  start?: string
  end?: string
}

/** "LMS/r_LMS/1001227_LMS-TH/58.1" and "…/58.2" are parts of one report: "1001227". "LMS/638635.1" → "638635". */
export function reportKey(id: string | undefined): string | null {
  return id?.match(/LMS\/(?:r_LMS\/)?(\d+)/)?.[1] ?? null
}

/** Only construction work, never accidents, jams, fire brigade operations or the "open again" follow-ups. */
export function isRoadworks(p: MeldungProps): boolean {
  if (!p.description || /wieder offen|wieder frei|beseitigt|besteht nicht mehr|beendet|wieder in betrieb/i.test(p.description)) return false
  if (p.status === "BAUSTELLE" || p.art === "ConstructionWorks") return true
  return p.art === "MaintenanceWorks" && p.art_detail === "roadworks"
}

/** "2027-01-11T22:59:00" (UTC, no zone) → "2027-01-11" in Hamburg. */
export function hamburgDate(v: string | undefined): string | null {
  if (!v || !/^\d{4}-\d{2}-\d{2}T/.test(v)) return null
  const d = new Date(/Z|[+-]\d{2}:?\d{2}$/.test(v) ? v : `${v}Z`)
  if (Number.isNaN(d.getTime())) return null
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" }).format(d)
}

export type Meldung = {
  /** "Haakestraße", "Weg beim Jäger"; null when the report names no street ("Hamburg"). */
  road: string | null
  /** "in Richtung Norden", "stadteinwärts" */
  direction: string | null
  /** "zwischen Thörlstraße und Niemannstraße", "in Höhe Bramfelder Weg" */
  section: string | null
  /** What drivers, cyclists and walkers find, in the report's words: "in beiden Richtungen gesperrt", "Blockabfertigung". */
  limits: string[]
  /** Further lines of the report ("Einbahnstraßenregelung Richtung Westen"). */
  notes: string[]
}

/**
 * "Hamburg, Haakestraße\nzwischen Thörlstraße und Niemannstraße\ngesperrt, Bauarbeiten, bis voraussichtlich 11.01.2027\nEinbahnstraßenregelung Richtung Westen"
 */
export function parseMeldung(description: string): Meldung {
  const lines = description
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const head = lines.shift() ?? ""
  // "B5 Hamburg, Barmbeker Straße", "Ortsdurchfahrt Hamburg, Weg beim Jäger", "Hansestadt Hamburg, Sandmoorweg"
  let road: string | null = head.includes(",") ? head.slice(head.indexOf(",") + 1).trim() : null
  let direction: string | null = null
  if (road) {
    const dir = road.match(/,?\s+(in Richtung \S.*|stadteinwärts|stadtauswärts)$/i) ?? road.match(/,\s*(stadteinwärts|stadtauswärts)$/i)
    if (dir) {
      direction = dir[1]!.trim()
      road = road.slice(0, dir.index).replace(/,\s*$/, "").trim()
    }
    road = road.replace(/^B\d+,\s*/, "") || null
  }
  const section = lines[0] && /^(zwischen|in Höhe|ab|vor|hinter|im Bereich)\b/i.test(lines[0]) ? lines.shift()! : null
  const limitLine = lines.shift() ?? ""
  const limits = limitLine
    .split(/,\s*/)
    .map((s) => s.trim())
    .filter((s) => s && !/^bauarbeiten$/i.test(s) && !/^(von .*)?bis\b/i.test(s) && !/^(am|ab) \d/.test(s))
  return { road, direction, section, limits, notes: lines }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const sentence = (s: string) => (/[.!?]$/.test(s) ? cap(s) : `${cap(s)}.`)

/** One plain sentence per limit; the report's words where they are clear, plain words where they are jargon. */
function limitSentence(limit: string, direction: string | null): { de: string; en: string } {
  const l = limit.toLowerCase()
  const where = direction ? ` ${direction}` : ""
  if (/gesperrt/.test(l)) {
    const how = limit.replace(/\s*gesperrt\s*/i, "").trim()
    return { de: `Die Straße ist${how ? ` ${how}` : ""}${where} gesperrt.`, en: "The street is closed." }
  }
  if (/^fahrbahnverengung$/.test(l)) return { de: "Die Fahrbahn ist schmaler.", en: "The road is narrowed." }
  if (/verengt/.test(l)) return { de: sentence(limit), en: "The road is narrowed." }
  if (/blockabfertigung/.test(l)) return { de: "Autos fahren abwechselnd an der Baustelle vorbei.", en: "Traffic passes the works in turns." }
  if (/ampel/.test(l)) return { de: "Eine Baustellenampel regelt den Verkehr.", en: "Temporary traffic lights control the traffic." }
  if (/kraneinsatz/.test(l)) return { de: "Ein Kran steht auf der Straße.", en: "A crane is working on the street." }
  const width = limit.match(/fahrbahnbreite von ([\d,]+ ?m)/i)
  if (width) return { de: `Die Fahrbahn ist höchstens ${width[1]} breit.`, en: `The road is at most ${width[1]} wide.` }
  return { de: sentence(limit), en: "" }
}

export type RoadworksTexts = { title: Localized; about: Localized; forYou: Localized | null }

/** Title, "Worum geht's?" and "Für dich" for one report, only from what it says. */
export function roadworksTexts(m: Meldung): RoadworksTexts {
  const closed = m.limits.find((l) => /gesperrt/i.test(l))
  const narrowed = m.limits.some((l) => /verengt|verengung/i.test(l))
  const half = closed && /halbseitig/i.test(closed)
  const title: Localized = m.road
    ? closed
      ? half
        ? { de: `${m.road} halbseitig gesperrt`, en: `${m.road} partly closed` }
        : { de: `${m.road} gesperrt`, en: `${m.road} closed` }
      : narrowed
        ? { de: `${m.road}: Fahrbahn verengt`, en: `${m.road}: road narrowed` }
        : { de: `Bauarbeiten: ${m.road}`, en: `Roadworks: ${m.road}` }
    : { de: m.section ? `Bauarbeiten ${m.section}` : "Bauarbeiten", en: "Roadworks" }
  const about: Localized = m.section
    ? { de: `Bauarbeiten ${m.section}${m.road ? ` (${m.road})` : ""}.`, en: `Roadworks ${m.section.replace(/^zwischen (.+) und (.+)$/i, "between $1 and $2").replace(/^in Höhe /i, "at ")}.` }
    : { de: `Bauarbeiten${m.road ? ` in der Straße ${m.road}` : ""}, gemeldet von der Polizei.`, en: "Roadworks reported by the police." }
  const parts = m.limits.map((l) => limitSentence(l, m.direction))
  const notes = m.notes.filter((n) => !/^\s*(von|bis)\b/i.test(n)).map(sentence)
  const de = [...new Set([...parts.map((p) => p.de), ...notes])].join(" ")
  const en = parts.map((p) => p.en).filter(Boolean).join(" ")
  return { title, about, forYou: de ? { de, en: en || de } : null }
}
