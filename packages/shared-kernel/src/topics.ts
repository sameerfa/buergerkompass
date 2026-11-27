import type { Localized } from "./index"

/** The topics from the PRD (§4.7) plus Sicherheit, Gesundheit and Migration. One taxonomy for projects, papers and, later, people. */
export const TOPICS = ["wohnen", "verkehr", "familie", "klima", "geld", "sicherheit", "gesundheit", "migration", "leben"] as const
export type TopicKey = (typeof TOPICS)[number]

export const TOPIC_LABEL: Record<TopicKey, { short: Localized; long: Localized }> = {
  wohnen: { short: { de: "Wohnen", en: "Housing" }, long: { de: "Wohnen & Stadtentwicklung", en: "Housing & urban development" } },
  verkehr: { short: { de: "Verkehr", en: "Transport" }, long: { de: "Verkehr & Mobilität", en: "Transport & mobility" } },
  familie: { short: { de: "Familie", en: "Families" }, long: { de: "Familie & Bildung", en: "Families & education" } },
  klima: { short: { de: "Klima", en: "Climate" }, long: { de: "Klima & Umwelt", en: "Climate & environment" } },
  geld: { short: { de: "Geld", en: "Money" }, long: { de: "Geld & Verwaltung", en: "Money & administration" } },
  leben: { short: { de: "Zusammenleben", en: "Community" }, long: { de: "Leben & Zusammenhalt", en: "Community & everyday life" } },
  sicherheit: { short: { de: "Sicherheit", en: "Safety" }, long: { de: "Sicherheit & Ordnung", en: "Safety & public order" } },
  gesundheit: { short: { de: "Gesundheit", en: "Health" }, long: { de: "Gesundheit & Pflege", en: "Health & care" } },
  migration: { short: { de: "Migration", en: "Immigration" }, long: { de: "Migration & Integration", en: "Immigration & integration" } },
}

/**
 * Keyword rules, German, lower case. A pattern matches anywhere in a word unless it starts with "^"
 * (word start only) or ends with "$" (whole word). German compounds ("Fahrradbügel", "Anwohnerparken")
 * are why most patterns match inside words. Street names are never a signal ("straße" is not listed).
 */
const RULES: Record<TopicKey, string[]> = {
  verkehr: [
    "radverkehr", "radweg", "fahrrad", "^velo", "radroute", "parken", "parkplatz", "parkraum", "stellpl", "^tempo",
    "verkehr", "^ampel", "kreuzung", "^bus$", "^busse", "buslinie", "haltestelle", "^hvv", "u-bahn", "s-bahn",
    "fußweg", "gehweg", "zebrastreifen", "querung", "^lkw", "carsharing", "ladesäule", "ladepunkt", "e-scooter",
    "fahrbahn", "radfahr", "fußgänger", "schulweg", "brücke", "straßenzug", "^aufzug", "verkehrsführung",
  ],
  wohnen: [
    "wohnung", "^wohnen", "wohnbau", "^miet", "bebauungsplan", "bauvorhaben", "neubau", "^bauen", "bebauung",
    "stadtentwicklung", "städtebau", "sanierungsgebiet", "erhaltungsverordnung", "leerstand", "baugenehmigung",
    "quartiersentwicklung", "gewerbefläche", "^grundstück", "^entwicklung", "denkmal", "leitung",
  ],
  familie: [
    "^kita", "kindertages", "^schul", "grundschule", "spielplatz", "^jugend", "^kinder", "^familie", "^bildung",
    "^ganztag", "^hort$", "haus der jugend", "^ausbildung",
  ],
  klima: [
    "^baum", "bäume", "baumfäll", "grünfläche", "grünanlage", "^park$", "parkanlage", "^grün$", "^klima", "^umwelt",
    "^natur", "^wald", "gewässer", "^müll", "^lärm", "^hitze", "regenwasser", "begrünung", "^energie", "^solar",
    "photovoltaik", "^biotop", "^insekt", "^bach$", "^bäche",
  ],
  geld: [
    "^haushalt", "zuwendung", "sondermittel", "quartiersfonds", "^kosten", "gebühr", "^finanz", "^verwaltung",
    "digitalisierung", "^steuer", "bezirksamt personal",
  ],
  leben: [
    "^kultur", "stadtteilkultur", "^sport", "^senior", "nachbarschaft", "bücherhalle", "obdach", "unterbringung",
    "barrierefrei", "inklusion",
    "gedenk", "ehrenamt", "^verein", "^bürgerhaus", "sitzbänk", "sitzbank",
  ],
  sicherheit: [
    "^sicherheit", "^polizei", "kriminal", "^feuerwehr", "ordnungsdienst", "videoüberwachung", "waffenverbot",
    "^gewalt", "^einbruch", "angstraum", "^sicherheitsgefühl",
  ],
  gesundheit: [
    "gesundheit", "^pflege", "^kranken", "^klinik", "ärzt", "^arzt", "hausarzt", "kinderarzt", "^apotheke",
    "^sucht", "^drogen", "^impf", "^hebamme", "^poliklinik",
  ],
  migration: [
    "^migration", "migrant", "geflüchtet", "flüchtling", "^asyl", "zuwander", "einwander", "zugewandert",
    "^integration", "einbürgerung", "^ausländer", "aufenthalt", "erstaufnahme", "folgeunterkunft",
    "abschiebung", "bleiberecht", "^schutzsuchend",
  ],
}

function matches(words: string[], text: string, pattern: string): boolean {
  if (pattern.includes(" ")) return text.includes(pattern)
  const start = pattern.startsWith("^")
  const whole = pattern.endsWith("$")
  const p = pattern.replace(/^\^/, "").replace(/\$$/, "")
  return words.some((w) => (whole ? (start ? w === p : w.endsWith(p)) : start ? w.startsWith(p) : w.includes(p)))
}

/** Up to two topics, best match first. Empty when no rule fits: then the item simply has no topic. */
export function topicsOf(...texts: (string | null | undefined)[]): TopicKey[] {
  const text = texts.filter(Boolean).join(" ").toLowerCase()
  const words = text.split(/[^a-zäöüß0-9-]+/).filter(Boolean)
  const scored = TOPICS.map((k) => ({ k, n: RULES[k].filter((p) => matches(words, text, p)).length }))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n)
  return scored.slice(0, 2).map((s) => s.k)
}
