import type { Localized } from "@workspace/shared-kernel"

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
  ["mitteilungsvorlage", {
    label: { de: "Info vom Amt", en: "Update from the office" },
    explain: { de: "Eine Behörde informiert die Politik über etwas. Abgestimmt wird darüber nicht.", en: "An authority informs politicians about something. There's no vote on it." },
  }],
  ["mitteilung", {
    label: { de: "Antwort vom Amt", en: "Reply from the office" },
    explain: { de: "Das Amt antwortet auf eine Frage oder Bitte der Politik.", en: "The office replies to a question or request from politicians." },
  }],
  ["beschlussvorlage", {
    label: { de: "Vorschlag zum Abstimmen", en: "Proposal for a vote" },
    explain: { de: "Das Amt legt etwas vor, über das die Politik entscheiden soll.", en: "The office proposes something for politicians to decide on." },
  }],
  ["beschlussempfehlung", {
    label: { de: "Empfehlung aus dem Ausschuss", en: "Committee recommendation" },
    explain: { de: "Ein Ausschuss empfiehlt, wie die Bezirksversammlung entscheiden soll.", en: "A committee recommends how the district council should decide." },
  }],
  ["interfraktioneller antrag", {
    label: { de: "Antrag mehrerer Fraktionen", en: "Cross-party motion" },
    explain: { de: "Mehrere Fraktionen wollen gemeinsam, dass etwas passiert.", en: "Several party groups jointly want something to happen." },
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
