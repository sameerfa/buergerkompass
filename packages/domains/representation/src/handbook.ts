/**
 * Members of the Bürgerschaft from its own handbook "Abgeordnete und Gremien" (Band 1), the official
 * source: Wahlkreisabgeordnete per constituency and members elected via the Landeslisten, with seat
 * changes (nachgerückt, Mandat ruht, Mandat niedergelegt). Replaces the Wikipedia list once a read
 * looks complete (see isComplete); otherwise the app keeps the Wikipedia data.
 */

/** 1. Auflage, Stand Februar 2026. A new edition gets a new URL: update here. */
export const HANDBOOK_URL =
  "https://www.hamburgische-buergerschaft.de/resource/blob/1153278/4d4c1a8f9c62c592065df8ea0b8fadec/handbuch-1-februar-2026-data.pdf"
export const HANDBOOK_STAND = "Februar 2026"

export type HandbookMember = {
  name: string
  party: string
  /** "1"…"17" for Wahlkreisabgeordnete, null for the Landeslisten. */
  constituencyNo: string | null
  constituencyLabel: string | null
  listPosition: number | null
  /** As the handbook writes it: "nachgerückt", "Mandat ruht zurzeit", "Mandat niedergelegt" … */
  note: string | null
  /** False when the seat rests (member of the Senate), was given up or not accepted. */
  active: boolean
}

const PARTY = "SPD|CDU|GRÜNE|Grüne|Die Linke|DIE LINKE|Linke|AfD|FDP|Volt|BSW|fraktionslos"
const PARTY_LINE = new RegExp(`^(${PARTY})$`)
// "Mandat nicht angenommen" often arrives cut after "nicht" (line break in the PDF).
const INACTIVE = /ruht|niedergelegt|Mandat nicht|nicht angenommen|ausgeschieden|verstorben|verzichtet/i

export function normaliseHandbookParty(p: string): string {
  if (/^gr(ü|ue)ne$/i.test(p)) return "GRÜNE"
  if (/linke/i.test(p)) return "Die Linke"
  return p
}

/** One line per row. Names broken at their hyphen ("Barth-" / "Dworzyński, Julia SPD") are joined again. */
/** PDF text gives some accents as a separate mark before the letter ("Dworzy´nski"): put them back on the letter ("Dworzyński"). */
const SPACING: Record<string, string> = { "´": "\u0301", "`": "\u0300", "¨": "\u0308", "ˇ": "\u030C", "˜": "\u0303", "¸": "\u0327", "˛": "\u0328", "˝": "\u030B", "˚": "\u030A" }
export function fixAccents(s: string): string {
  return s.replace(/([´`¨ˇ˜¸˛˝˚])(\p{L})/gu, (_, mark: string, letter: string) => letter + SPACING[mark]!).normalize("NFC")
}

export function lines(text: string): string[] {
  const out: string[] = []
  for (const raw of fixAccents(text.replace(/\r/g, "")).split("\n")) {
    const l = raw.replace(/\s+/g, " ").trim()
    if (!l) continue
    const prev = out[out.length - 1]
    if (prev && /\p{L}-$/u.test(prev) && /^\p{L}/u.test(l)) out[out.length - 1] = prev + l
    // A row broken after the surname's comma ("von Treuenfels-Frowein," / "Anna-Elisabeth 2").
    else if (prev && /^(?:(?:von|van|de|zu|vom|ten)\s+)?\p{Lu}[\p{L}\p{M}' -]{1,40},$/u.test(prev) && /^\p{L}/u.test(l)) out[out.length - 1] = `${prev} ${l}`
    else out.push(l)
  }
  return out
}

/** A note on its own line ("nachgerückt") belongs to the row above. */
const NOTE_LINE = /^(nachgerückt|Mandat .+|ausgeschieden.*|verstorben.*)$/i

const NAME = `((?:(?:von|van|de|zu|vom|von der|von dem|ten)\\s+)?[A-ZÄÖÜ\\p{Lu}][\\p{L}\\p{M}' -]{1,40}),\\s*([\\p{L}\\p{M}.' -]{2,60}?)`
/** Constituency table: "Otto, Lena SPD", "Wiese, Dr. Götz Tobias CDU Mandat niedergelegt". The party is required. */
const WK_MEMBER = new RegExp(`^${NAME}\\s+(${PARTY})(?:\\s+(.+))?$`, "u")
/** List table under a party heading: "Veit, Carola 2", "Tschentscher, Dr. Peter 1 Mandat ruht zurzeit". The list position is required. */
const LIST_MEMBER = new RegExp(`^${NAME}\\s+(\\d{1,3})(?:\\s+(.+))?$`, "u")

function person(last: string, first: string, note: string | undefined) {
  const n = note?.trim() || null
  return { name: `${first.trim()} ${last.trim()}`, note: n, active: !(n && INACTIVE.test(n)) }
}

function wkMember(line: string) {
  const m = line.match(WK_MEMBER)
  return m ? { ...person(m[1]!, m[2]!, m[4]), party: normaliseHandbookParty(m[3]!), listPosition: null } : null
}

function listMember(line: string, party: string | null) {
  const m = line.match(LIST_MEMBER)
  return m && party ? { ...person(m[1]!, m[2]!, m[4]), party: normaliseHandbookParty(party), listPosition: Number(m[3]) } : null
}

export type Handbook = { members: HandbookMember[]; unread: string[]; sections: { constituencies: string; lists: string } }

/** A line that looks like a member row ("Name, Vorname …") but wasn't read as one. */
const LOOKS_LIKE_ROW = /^(?:(?:von|van|de|zu|vom|ten)\s+)?[\p{Lu}][\p{L}\p{M}' -]{1,40},\s*\p{L}/u

/** The list table is over where other parts begin: birth dates, photo credits (";"-separated names). */
const PAST_LIST = /;|\b\d{1,2}\.\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\s+\d{4}\b/

/** Reads the handbook's text (from the PDF). Tolerant to page numbers and running heads between rows. */
export function readHandbook(text: string): Handbook {
  const all = lines(text)
  const wkStart = all.findIndex((l) => /^Wahlkreisabgeordnete\b/i.test(l))
  const listStart = all.findIndex((l, i) => i > wkStart && /^Über die Landeslisten/i.test(l))
  const members: HandbookMember[] = []
  const unread: string[] = []

  // Wahlkreisabgeordnete: "Wahlkreis 8 Eppendorf – Winterhude – Hoheluft-Ost", then the elected with their party.
  const wkLines = wkStart >= 0 ? all.slice(wkStart, listStart > wkStart ? listStart : undefined) : []
  let wk: { no: string; label: string } | null = null
  for (const l of wkLines) {
    const h = l.match(/^Wahlkreis\s+(\d{1,2})\b\s*[:–-]?\s*(.*)$/)
    if (h && Number(h[1]) >= 1 && Number(h[1]) <= 17) {
      wk = { no: h[1]!, label: `${h[1]} - ${h[2]!.trim()}`.replace(/\s+-\s*$/, "") }
      continue
    }
    if (!wk) continue
    if (NOTE_LINE.test(l) && members.length && members[members.length - 1]!.constituencyNo === wk.no && !members[members.length - 1]!.note) {
      const last = members[members.length - 1]!
      members[members.length - 1] = { ...last, note: l, active: !INACTIVE.test(l) }
      continue
    }
    const m = wkMember(l)
    if (m) members.push({ ...m, constituencyNo: wk.no, constituencyLabel: wk.label })
    else if (LOOKS_LIKE_ROW.test(l)) unread.push(l)
  }

  // Landeslisten: a party heading, then "Name, Vorname <Listenplatz> <Mandatsveränderung>".
  const listLines = listStart >= 0 ? all.slice(listStart) : []
  let party: string | null = null
  for (const l of listLines) {
    if (PARTY_LINE.test(l)) {
      party = l
      continue
    }
    // The table ends where the next part of the handbook begins.
    if (members.some((x) => x.constituencyNo === null) && (/^(Mandatsveränderungen|Organigramm|Präsidium|Ältestenrat|Fraktionen|Bildnachweis)\b/.test(l) || PAST_LIST.test(l))) break
    const last = members[members.length - 1]
    if (NOTE_LINE.test(l) && last && last.constituencyNo === null && !last.note) {
      members[members.length - 1] = { ...last, note: l, active: !INACTIVE.test(l) }
      continue
    }
    const m = listMember(l, party)
    if (m) members.push({ ...m, constituencyNo: null, constituencyLabel: null })
    else if (party && LOOKS_LIKE_ROW.test(l) && !/^Nachname, Vorname/.test(l)) unread.push(l)
  }

  return {
    members,
    unread,
    sections: {
      constituencies: wkLines.slice(0, 40).join("\n"),
      lists: listLines.slice(0, 40).join("\n"),
    },
  }
}

/**
 * Only a complete read replaces the Wikipedia list: all 17 constituencies with at least 3 sitting
 * members each, 115–121 sitting members in total (121 seats), a successor for every vacated seat,
 * no unread member rows and no duplicates.
 */
export function isComplete(members: HandbookMember[], unread: string[] = []): { ok: boolean; why: string[] } {
  const active = members.filter((m) => m.active)
  const why: string[] = []
  if (unread.length) why.push(`nicht gelesen: ${unread.slice(0, 5).join(" | ")}`)
  for (let i = 1; i <= 17; i++) {
    const n = active.filter((m) => m.constituencyNo === String(i)).length
    if (n < 3) why.push(`Wahlkreis ${i}: ${n} Abgeordnete`)
  }
  // The Bürgerschaft has 121 seats; a few may be briefly vacant, never more than 121 sitting.
  if (active.length < 115 || active.length > 121) why.push(`${active.length} Abgeordnete insgesamt (121 Sitze)`)
  // Every seat that became vacant has a successor in the same constituency or on the same party list.
  // A missing successor means a row was not read (e.g. a name broken across lines).
  const groups = new Map<string, HandbookMember[]>()
  for (const m of members) {
    const k = m.constituencyNo ? `Wahlkreis ${m.constituencyNo}` : `Liste ${m.party}`
    groups.set(k, [...(groups.get(k) ?? []), m])
  }
  for (const [k, g] of groups) {
    // Only seats that were taken and then left: a seat not accepted goes to the next candidate without a note.
    const vacated = g.filter((m) => !m.active && !(m.note && /Mandat nicht|nicht angenommen/i.test(m.note))).length
    const successors = g.filter((m) => m.note && /nachgerückt/i.test(m.note)).length
    if (successors < vacated) why.push(`${k}: ${vacated} ausgeschieden, aber nur ${successors} nachgerückt`)
  }
  const twice = active.map((m) => m.name).filter((n, i, a) => a.indexOf(n) !== i)
  if (twice.length) why.push(`doppelt: ${[...new Set(twice)].join(", ")}`)
  return { ok: why.length === 0, why }
}
