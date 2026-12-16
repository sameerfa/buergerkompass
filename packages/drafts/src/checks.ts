/**
 * Automatic checks from the editorial guide (claude/redaktionsleitfaden.md). Every AI text runs
 * through them; a text that fails twice is left out ("lieber weglassen als raten").
 */

export type MatterField = "title" | "badge" | "about" | "forYou" | "next"

export type MatterTexts = { title: string; badge: string; about: string; forYou: string | null; next: string | null }

/** Value judgements and drama the guide rules out. */
const BANNED = /(?<!\p{L})(endlich|umstritten|gerettet|chaos|leider|zum glück|skandal|dringend nötig|katastroph\p{L}*|großartig|wichtiger schritt)(?!\p{L})/iu

/** Officialese and abbreviations a resident wouldn't know. */
const ABBREVIATIONS = /(?<!\p{L})(Drs\.|Drucksache|KUM|B-Plan|LSBG|BVM|BUKEA|FGÜ|LSA|BezVG|gem\.|i\.\s?V\.|o\.\s?g\.|bzgl\.|ggf\.|TOP|Petitum|Regionalausschuss \p{L}+-\p{L}+)(?!\p{L})/u

/** Officialese copied from the papers that residents don't use ("hochfrequentiert", "in Rede stehend"). */
const JARGON = /(?<!\p{L})(hochfrequentiert\p{L}*|in rede stehend\p{L}*|erforderlichkeit|maßgabe|beschlussempfehlung|kenntnisnahme|sachstand)(?!\p{L})/iu

const PARTIES = /(?<!\p{L})(SPD|CDU|GRÜNE|Grünen?|Linke|FDP|AfD|Volt|BSW)(?!\p{L})/u

const DATE = /(\d{1,2}\.\s?\d{1,2}\.(\d{2,4})?|(?<!\d)(19|20)\d{2}(?!\d)|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)/

const CONDITIONAL = /(?<!\p{L})(würde|würden|könnte|könnten|wäre|wären|hätte|hätten|müsste|müssten|dürfte)(?!\p{L})/iu

const EMOJI = /\p{Extended_Pictographic}/u

function sentences(s: string): number {
  return s.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9„])/u).filter(Boolean).length
}

/**
 * Problems per field, in German words the model can act on in its second try.
 * `step` is the matter's step: "gefordert"/"beratung" need the conditional in forYou.
 */
export function checkMatter(t: MatterTexts, step?: string): Partial<Record<MatterField, string[]>> {
  const out: Partial<Record<MatterField, string[]>> = {}
  const add = (f: MatterField, why: string) => (out[f] ??= []).push(why)
  const all: [MatterField, string | null][] = [["title", t.title], ["badge", t.badge], ["about", t.about], ["forYou", t.forYou], ["next", t.next]]
  for (const [f, v] of all) {
    if (v == null) continue
    if (!v.trim()) add(f, "leer")
    if (BANNED.test(v)) add(f, `Wertung: „${v.match(BANNED)![0]}“`)
    if (ABBREVIATIONS.test(v)) add(f, `Amtswort oder Abkürzung: „${v.match(ABBREVIATIONS)![0]}“`)
    if (EMOJI.test(v) || v.includes("!")) add(f, "Ausrufezeichen oder Emoji")
    if (/…|\.\.\./.test(v)) add(f, "abgeschnitten")
  }
  if (t.title.length > 45) add("title", `zu lang (${t.title.length} Zeichen, höchstens 45)`)
  if (/[?:&]/.test(t.title)) add("title", "Frage, Doppelpunkt oder & im Titel")
  if (PARTIES.test(t.title)) add("title", "Partei im Titel")
  if (t.badge.length > 40) add("badge", `zu lang (${t.badge.length} Zeichen, höchstens 40)`)
  if (/folgt der empfehlung|stimmt der empfehlung zu|info an die politik|^stellungnahme/i.test(t.badge)) add("badge", "nur Verfahren: sag, was entschieden oder geantwortet wurde")
  for (const [f, v] of [["title", t.title], ["badge", t.badge], ["about", t.about], ["forYou", t.forYou]] as const) {
    if (v && /hauptausschuss/i.test(v)) add(f, "„Hauptausschuss“ kennt niemand: „Bezirksversammlung“ oder „der Bezirk“")
  }
  for (const [f, v] of all) if (v && /(?<!\p{L})verboten(?!\p{L})/iu.test(v)) add(f, "„verboten“ nur, wenn es so im Papier steht")
  for (const [f, v] of all) if (v && JARGON.test(v)) add(f, `Amtsdeutsch: „${v.match(JARGON)![0]}“ in einfache Worte übersetzen`)
  if (/[.?]$/.test(t.badge)) add("badge", "Abzeichen ist kein Satz")
  for (const [f, v, max] of [["about", t.about, 240], ["forYou", t.forYou, 220], ["next", t.next, 220]] as const) {
    if (v == null) continue
    if (v.length > max) add(f, `zu lang (${v.length} Zeichen, höchstens ${max})`)
    if (sentences(v) > 2) add(f, "mehr als zwei Sätze")
    if (!/[.]["“”»]?$/.test(v.trim())) add(f, "endet nicht mit einem Punkt")
  }
  if (t.forYou != null) {
    if (DATE.test(t.forYou)) add("forYou", "Datum gehört nicht in „Für dich“")
    if (/^(für dich|du)\s+(heißt|bedeutet)/i.test(t.forYou)) add("forYou", "beginnt mit „Für dich heißt das“")
    if ((step === "gefordert" || step === "beratung") && !CONDITIONAL.test(t.forYou) && !/(?<!\p{L})(nichts|vorerst|nicht)(?!\p{L})/iu.test(t.forYou))
      add("forYou", "nicht entschieden: Konjunktiv nötig („würde“, „könnte“)")
  }
  if (PARTIES.test(t.about)) add("about", "Partei gehört in die Zeile unter dem Titel")
  return out
}
