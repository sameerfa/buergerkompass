/**
 * Automatic checks from the editorial guide (claude/redaktionsleitfaden.md). Every AI text runs
 * through them; a text that fails twice is left out ("lieber weglassen als raten").
 */

export type MatterField = "title" | "badge" | "about" | "forYou" | "next" | "more"

export type MatterTexts = { title: string; badge: string; about: string; forYou: string | null; next: string | null; more?: string | null }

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

/** Content words (5+ letters) of a text, for "title repeats the badge". */
function words(s: string): Set<string> {
  return new Set((s.toLowerCase().match(/\p{L}{5,}/gu) ?? []).map((w) => w.slice(0, 6)))
}

/** What is known about the vote: the matter's step, the council's recorded result, and whether the newest paper itself reports the vote. */
export type VoteState = { step?: string; result?: string; voteReported?: boolean }

const OUTCOME = /(?<!\p{L})(beschlossen|beschließt|bewilligt|angenommen|zugestimmt|abgelehnt)(?!\p{L})/iu
const PASSED = /(?<!\p{L})(beschlossen|beschließt|bewilligt|angenommen|zugestimmt)(?!\p{L})/iu
/** "Ausschuss stimmt für …", "Von der Polizei abgelehnt": says whose decision it is, so nobody takes it for the council's. */
const NAMES_WHO = /ausschuss|beirat|behörde|polizei|amt(?:es)?(?!\p{L})|senat|hochbahn/iu

/**
 * True when the badge claims an outcome nobody recorded: "Prüfauftrag beschlossen" while the council's vote is
 * still to come, or "beschlossen" on a motion that was turned down.
 */
export function badgeOverclaims(badge: string, v: VoteState): boolean {
  if (v.result === "rejected" || v.result === "withdrawn") return PASSED.test(badge) && !/ablehn|nicht/i.test(badge)
  if ((v.step !== "gefordert" && v.step !== "beratung") || v.voteReported) return false
  return OUTCOME.test(badge) && !NAMES_WHO.test(badge) && !/(?<!\p{L})soll(en)?(?!\p{L})/iu.test(badge)
}

/** The card shows badge and title on top of each other: the title must add something, not repeat it. */
export function repeatsBadge(title: string, badge: string): boolean {
  const b = words(badge)
  const shared = [...words(title)].filter((w) => b.has(w))
  return shared.length >= 2 || (shared.length === 1 && words(title).size <= 2)
}

function sentences(s: string): number {
  return s.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9„])/u).filter(Boolean).length
}

/**
 * Problems per field, in German words the model can act on in its second try.
 * `step` is the matter's step: "gefordert"/"beratung" need the conditional in forYou.
 */
export function checkMatter(t: MatterTexts, step?: string, bezirk?: string | null, vote: Omit<VoteState, "step"> = {}): Partial<Record<MatterField, string[]>> {
  const out: Partial<Record<MatterField, string[]>> = {}
  const add = (f: MatterField, why: string) => (out[f] ??= []).push(why)
  const all: [MatterField, string | null][] = [["title", t.title], ["badge", t.badge], ["about", t.about], ["forYou", t.forYou], ["next", t.next], ["more", t.more ?? null]]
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
  if (repeatsBadge(t.title, t.badge)) add("title", "wiederholt das Abzeichen: der Titel sagt, worum es geht (welcher Ausschuss, welche Person, welcher Ort), das Abzeichen, wo es steht")
  if ((step === "gefordert" || step === "beratung") && /(?<!\p{L})beschlossen(?!\p{L})/iu.test(t.title)) add("title", "„beschlossen“ im Titel, obwohl noch nichts entschieden ist")
  if ((step === "gefordert" || step === "beratung") && /(?<!\p{L})soll(en)?(?!\p{L})/iu.test(t.title)) add("title", "„soll“ im Titel, obwohl noch nichts entschieden ist: beschreib das Gewollte („Feuerwehr zu Tempo 30 befragen“)")
  // The reader lives in this Bezirk: "in Hamburg-Nord" tells them nothing. Name the street, the Stadtteil or the topic.
  if (bezirk) {
    const own = new RegExp(`(?<!\\p{L})(in |im Bezirk )?${bezirk.replace(/[-]/g, "[- ]")}(?!\\p{L})`, "iu")
    for (const [f, v] of [["title", t.title], ["about", t.about]] as const) {
      if (own.test(v)) add(f, `„${bezirk}“ sagt nichts, die Leute wohnen dort: nenn Straße, Stadtteil oder das Thema`)
    }
  }
  if (t.badge.length > 40) add("badge", `zu lang (${t.badge.length} Zeichen, höchstens 40)`)
  if (/folgt der empfehlung|stimmt der empfehlung zu|info an die politik|^stellungnahme/i.test(t.badge)) add("badge", "nur Verfahren: sag, was entschieden oder geantwortet wurde")
  for (const [f, v] of [["title", t.title], ["badge", t.badge], ["about", t.about], ["forYou", t.forYou]] as const) {
    if (v && /hauptausschuss/i.test(v)) add(f, "„Hauptausschuss“ kennt niemand: „Bezirksversammlung“ oder „der Bezirk“")
  }
  for (const [f, v] of all) if (v && /(?<!\p{L})verboten(?!\p{L})/iu.test(v)) add(f, "„verboten“ nur, wenn es so im Papier steht")
  for (const [f, v] of all) if (v && JARGON.test(v)) add(f, `Amtsdeutsch: „${v.match(JARGON)![0]}“ in einfache Worte übersetzen`)
  if (badgeOverclaims(t.badge, { ...vote, step }))
    add("badge", vote.result === "rejected" || vote.result === "withdrawn" ? "nicht angenommen: sag „abgelehnt“ oder „zurückgezogen“" : "die Bezirksversammlung hat noch nicht abgestimmt: sag, wer („Ausschuss empfiehlt …“)")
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
  if (t.more != null) {
    if (t.more.length > 700) add("more", `zu lang (${t.more.length} Zeichen, höchstens 700)`)
    if (sentences(t.more) > 5) add("more", "mehr als fünf Sätze")
    if (!/[.]["“”»]?$/.test(t.more.trim())) add("more", "endet nicht mit einem Punkt")
    if (t.more.trim() === t.about.trim()) add("more", "wiederholt „about“")
  }
  return out
}
