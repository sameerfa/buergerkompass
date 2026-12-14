import type { Localized, Step } from "@workspace/shared-kernel"

export type KindLabel = { label: Localized; explain: Localized }

/**
 * District council paper types (ALLRIS "Drucksachenart") in plain words. Reviewed by hand;
 * types not listed here get an AI-drafted label once, stored in decisions.kind_labels.
 * Matched by prefix after normalising, so "Mitteilungsvorlage Bezirksamt (öffentlich)" finds its entry.
 */
const GLOSSARY: [string, KindLabel][] = [
  ["mitteilungsvorlage bezirksamt", {
    label: { de: "Info vom Bezirksamt", en: "Update from the district office" },
    explain: { de: "Das Bezirksamt informiert die Politik, z. B. über den Stand eines Projekts oder eine Antwort auf eine Bitte.", en: "The district office informs politicians, e.g. about a project's progress or a reply to a request." },
  }],
  ["mitteilungsvorlage vorsitzend", {
    label: { de: "Info von der Vorsitzenden", en: "Update from the council chair" },
    explain: { de: "Die Vorsitzende der Bezirksversammlung reicht etwas an die Politik weiter, z. B. Antworten von Behörden. Abgestimmt wird darüber nicht.", en: "The chair of the district council passes something on to politicians, e.g. replies from authorities. There's no vote on it." },
  }],
  ["mitteilungsvorlage", {
    label: { de: "Info vom Amt", en: "Update from the office" },
    explain: { de: "Eine Behörde informiert die Politik über etwas. Abgestimmt wird darüber nicht.", en: "An authority informs politicians about something. There's no vote on it." },
  }],
  ["mitteilung", {
    label: { de: "Info vom Amt", en: "Update from the office" },
    explain: { de: "Das Amt informiert die Politik oder antwortet auf eine Bitte. Abgestimmt wird darüber nicht.", en: "The office informs politicians or replies to a request. There's no vote on it." },
  }],
  ["antwort", {
    label: { de: "Antwort vom Amt", en: "Reply from the office" },
    explain: { de: "Das Amt antwortet auf eine Frage der Politik. Die Antwort ist öffentlich.", en: "The office answers a question from politicians. The answer is public." },
  }],
  ["beschlussvorlage", {
    label: { de: "Vorschlag zum Abstimmen", en: "Proposal for a vote" },
    explain: { de: "Das Amt legt etwas vor, über das die Politik entscheiden soll.", en: "The office proposes something for politicians to decide on." },
  }],
  ["vorlage", {
    label: { de: "Unterlage für die Sitzung", en: "Paper for the meeting" },
    explain: { de: "Ein Papier, über das ein Ausschuss oder die Bezirksversammlung spricht, oft mit Infos oder einem Vorschlag vom Amt.", en: "A paper a committee or the district council discusses, often with information or a proposal from the office." },
  }],
  ["beschlussempfehlung", {
    label: { de: "Empfehlung aus dem Ausschuss", en: "Committee recommendation" },
    explain: { de: "Ein Ausschuss empfiehlt, wie die Bezirksversammlung entscheiden soll.", en: "A committee recommends how the district council should decide." },
  }],
  ["interfraktioneller antrag", {
    label: { de: "Antrag mehrerer Fraktionen", en: "Cross-party motion" },
    explain: { de: "Mehrere Fraktionen wollen gemeinsam, dass etwas passiert.", en: "Several party groups jointly want something to happen." },
  }],
  ["gemeinsamer antrag", {
    label: { de: "Antrag mehrerer Fraktionen", en: "Cross-party motion" },
    explain: { de: "Mehrere Fraktionen wollen gemeinsam, dass etwas passiert.", en: "Several party groups jointly want something to happen." },
  }],
  ["dringlichkeitsantrag", {
    label: { de: "Eiliger Antrag", en: "Urgent motion" },
    explain: { de: "Ein Antrag, der schnell behandelt werden soll.", en: "A motion that should be dealt with quickly." },
  }],
  ["dringlicher antrag", {
    label: { de: "Eiliger Antrag", en: "Urgent motion" },
    explain: { de: "Ein Antrag, der schnell behandelt werden soll.", en: "A motion that should be dealt with quickly." },
  }],
  ["antrag", {
    label: { de: "Antrag", en: "Motion" },
    explain: { de: "Eine Fraktion will, dass etwas passiert, und lässt darüber abstimmen.", en: "A party group wants something to happen and puts it to a vote." },
  }],
  ["große anfrage", {
    label: { de: "Große Frage an das Amt", en: "Major question to the office" },
    explain: { de: "Eine Fraktion stellt dem Amt ausführliche Fragen. Die Antwort wird öffentlich.", en: "A party group asks the office detailed questions. The answer is public." },
  }],
  ["kleine anfrage", {
    label: { de: "Frage an das Amt", en: "Question to the office" },
    explain: { de: "Ein:e Abgeordnete:r fragt beim Amt nach. Die Antwort wird öffentlich.", en: "A council member asks the office something. The answer is public." },
  }],
  ["auskunftsersuchen", {
    label: { de: "Frage an das Amt", en: "Question to the office" },
    explain: { de: "Die Politik bittet das Amt um Auskunft zu einem Thema.", en: "Politicians ask the office for information on a topic." },
  }],
  ["anfrage", {
    label: { de: "Frage an das Amt", en: "Question to the office" },
    explain: { de: "Die Politik fragt beim Amt oder einer Behörde nach. Die Antwort wird öffentlich.", en: "Politicians ask the office or an authority something. The answer is public." },
  }],
  ["eingabe", {
    label: { de: "Anliegen von Bürger:innen", en: "Citizens' request" },
    explain: { de: "Menschen aus dem Bezirk haben sich mit einem Anliegen an die Politik gewandt.", en: "People from the district have brought a request to politicians." },
  }],
  ["stellungnahme", {
    label: { de: "Stellungnahme", en: "Statement" },
    explain: { de: "Jemand sagt offiziell seine Meinung zu einem Vorhaben.", en: "Someone officially states their view on a plan." },
  }],
  ["bericht", {
    label: { de: "Bericht", en: "Report" },
    explain: { de: "Ein Bericht, z. B. aus einem Ausschuss oder vom Amt.", en: "A report, e.g. from a committee or the office." },
  }],
]

export function normaliseKind(kind: string): string {
  return kind.toLowerCase().replace(/\s+/g, " ").trim()
}

export function glossaryKind(kind: string | null): KindLabel | null {
  if (!kind) return null
  const k = normaliseKind(kind)
  return GLOSSARY.find(([key]) => k.startsWith(key))?.[1] ?? null
}

// ---------------------------------------------------------------------------------------------
// Track: where a paper stands and who is behind it, from its type alone (no outcome data yet).

export type Track = "frage" | "antwort" | "antrag" | "eingabe" | "empfehlung" | "vorlage" | "info"

/** Where a paper of this track stands. Questions and answers sit in "Anfragen & Infos" (step "fragen"), plain updates have none. */
export const STEP_OF: Record<Track, Step | undefined> = {
  frage: "fragen",
  antwort: "fragen",
  antrag: "gefordert",
  eingabe: "gefordert",
  empfehlung: "beratung",
  vorlage: "beratung",
  info: undefined,
}

/** Maps the ALLRIS paper type to a track. Order matters: more specific prefixes first. */
const TRACKS: [string, Track][] = [
  ["mitteilung", "info"],
  ["bericht", "info"],
  ["stellungnahme", "info"],
  ["antwort", "antwort"],
  ["große anfrage", "frage"],
  ["kleine anfrage", "frage"],
  ["auskunftsersuchen", "frage"],
  ["anfrage", "frage"],
  ["beschlussempfehlung", "empfehlung"],
  ["beschlussvorlage", "vorlage"],
  ["vorlage", "vorlage"],
  ["eingabe", "eingabe"],
  ["interfraktioneller antrag", "antrag"],
  ["gemeinsamer antrag", "antrag"],
  ["dringlichkeitsantrag", "antrag"],
  ["dringlicher antrag", "antrag"],
  ["antrag", "antrag"],
]

export function trackOf(kind: string | null): Track | null {
  if (!kind) return null
  const k = normaliseKind(kind)
  return TRACKS.find(([key]) => k.startsWith(key))?.[1] ?? null
}

const PARTY: [RegExp, string][] = [
  [/^spd$/i, "SPD"],
  [/^cdu$/i, "CDU"],
  [/^(grüne|grünen|gruene|gruenen|grüne-|bündnis)$/i, "Grüne"],
  [/^(linke|linken|die linke)$/i, "Linke"],
  [/^fdp$/i, "FDP"],
  [/^afd$/i, "AfD"],
  [/^volt$/i, "Volt"],
  [/^bsw$/i, "BSW"],
]

function partyName(raw: string): string | null {
  const w = raw.trim()
  return PARTY.find(([re]) => re.test(w))?.[1] ?? null
}

/**
 * Party groups named as submitters, e.g. "Antrag der SPD-Fraktion", "der GRÜNEN Fraktion",
 * "Fraktionen von SPD und CDU". Only these phrasings count: a party mentioned in the text itself
 * ("die SPD fordert …") is not taken as the submitter.
 */
export function partiesOf(...texts: (string | null | undefined)[]): string[] {
  const text = texts.filter(Boolean).join(" ")
  const found = new Set<string>()
  for (const m of text.matchAll(/([A-Za-zÄÖÜäöü]+)[-\s]Fraktion\b/g)) {
    const p = partyName(m[1]!)
    if (p) found.add(p)
  }
  // "der Volt- und GRÜNE-Fraktion", "der SPD-, CDU- und FDP-Fraktion"
  for (const m of text.matchAll(/([A-Za-zÄÖÜäöü]+)-(?=,?\s*(?:und\s+)?(?:[A-Za-zÄÖÜäöü]+-,?\s*(?:und\s+)?)*[A-Za-zÄÖÜäöü]+-Fraktion)/g)) {
    const p = partyName(m[1]!)
    if (p) found.add(p)
  }
  for (const m of text.matchAll(/Fraktion(?:en)?\s+(?:der\s+|von\s+)?((?:[A-Za-zÄÖÜäöü]+(?:,\s*|\s+und\s+|\s*\+\s*)?){1,5})/g)) {
    for (const part of m[1]!.split(/,\s*|\s+und\s+|\s*\+\s*/)) {
      const p = partyName(part)
      if (p) found.add(p)
    }
  }
  return [...found]
}
