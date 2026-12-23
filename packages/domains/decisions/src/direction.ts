/**
 * Which way a recommendation points. The council votes on the recommendation, so when a committee recommends
 * turning a motion down, "beschlossen" means the motion is rejected (22-2539, Eimsbüttel). bv-hh has no field
 * for it, only the text. What the text doesn't settle is "unclear": then the app shows no result.
 */
export type Direction = "for" | "against" | "unclear"

/** The recommendation itself is called a rejection, or the paper's own resolution is one ("Der Antrag wird abgelehnt."). */
const REJECTING_RECOMMENDATION = /(?<!\p{L})ablehnende[nr]?\s+(?:Beschluss)?empfehlung/iu
const REJECTING_RESOLUTION = /^(?:Der|Die|Das)\s+(?:\p{L}*antrag|Drucksache|Eingabe|Petitum)[^.\n]{0,60}\swird\s+abgelehnt\.?$/imu
/**
 * Altona writes the resolution at the end of the text and only asks for approval in the petitum: "…, folgenden Beschluss
 * zu fassen: Die Beschlussempfehlung 22-1859.3 (siehe Anlage) wird abgelehnt." Only when nothing follows it.
 */
const REJECTING_END = /(?:folgenden\s+Beschluss\s+zu\s+fassen|(?:wie\s+folgt|Folgendes)\s+zu\s+beschließen)\s*:\s*(?:Der|Die|Das)\s+(?!Änderungs|Ergänzungs|Alternativ)(?:\p{L}*antrag|Drucksache|Eingabe|Vorlage|(?:Beschluss)?empfehlung)(?:[^.\n]|\.(?=\d)){0,60}\swird\s+abgelehnt\.?\s*$/iu
/** A resolution that only points to the committee's vote and doesn't say what is resolved. */
const ONLY_CONFIRMS = /(?:folgt|stimmt|schließt sich)\b[^.\n]*empfehlung|um\s+(?:Bestätigung|Zustimmung|Beschlussfassung)/i

/** "bei Ablehnung der AfD-Fraktion" names who voted no; the recommendation still passed (22-2763.1, Hamburg-Nord). */
const WHO_VOTED_NO = /(?<!\p{L})(?:bei|unter|gegen|mit|trotz)\s+(?:der\s+|die\s+)?Ablehnung(?!\p{L})/giu
const VOTE = /(?<!\p{L})(?:einstimmig|mehrheitlich|Stimmen|Fürstimmen|Gegenstimmen?)(?!\p{L})/iu
const TURNED_DOWN = /(?<!\p{L})(?:abgelehnt|lehnte?\s[^.]*\sab(?!\p{L}))/iu
const RECOMMENDS_NO = /(?<!\p{L})(?:empfiehlt|empfohlen|empfahl|Empfehlung)(?!\p{L}).*(?:abzulehnen|(?:die|zur|auf|:)\s+Ablehnung)/iu
const PASSED = /(?<!\p{L})(?:beschlossen|beschließt|beschloss|angenommen|zugestimmt|stimmte?\s[^.]*\szu(?!\p{L})|empfohlen|empfiehlt|empfahl|(?:Beschluss)?empfehlung)(?!\p{L})/iu
/** "einstimmig … zur Abgabe einer Beschlussempfehlung überwiesen" is a vote on where the motion goes, not on the motion (23-1799.1, Mitte). */
const REFERRED = /(?<!\p{L})(?:überwiesen|überwies|verwiesen|verwies)(?!\p{L})/iu
const ASKED_FOR = /(?<!\p{L})(?:Beschluss)?empfehlung(?!\p{L})/giu
const MENTIONS_NO = /(?<!\p{L})(?:abgelehnt|abzulehnen|Ablehnung)(?!\p{L})/iu
/** A vote on an amendment, or on single points, doesn't settle the motion as a whole. */
const AMENDMENT = /(?:Änderungs|Ergänzungs|Alternativ)antr/i
const POINTS = /(?<!\p{L})(?:Punkte?n?|Ziffern?|Nummern?|Spiegelstriche?)\s+\d/iu

/**
 * Whether a council vote "abgelehnt" on a recommendation to turn down still means the motion is rejected. In Mitte it
 * does: the council is asked to confirm the committee's vote and records its own on the motion (23-1799.1). Where it
 * votes on the recommendation itself, turning that down leaves the motion open.
 */
export function votesOnMotion(petitum: string): boolean {
  return /um\s+Bestätigung\s+des\s+Beschlusses/i.test(petitum)
}

export function directionOf(sachverhalt: string, petitum: string): Direction {
  if (REJECTING_RECOMMENDATION.test(`${sachverhalt}\n${petitum}`) || REJECTING_RESOLUTION.test(petitum) || REJECTING_END.test(sachverhalt)) return "against"

  let yes = false
  let no = false
  let doubt = false
  for (const raw of `${sachverhalt}\n${petitum}`.split(/\n|(?<=[.;:!?])\s+(?=[\p{Lu}„–])/u)) {
    const s = raw.replace(WHO_VOTED_NO, " ")
    if (AMENDMENT.test(s)) continue
    if (RECOMMENDS_NO.test(s) || (VOTE.test(s) && TURNED_DOWN.test(s))) {
      if (POINTS.test(s) || /(?<!\p{L})nicht(?!\p{L})/iu.test(s)) doubt = true
      else no = true
    } else if (MENTIONS_NO.test(s) && /antrag|drucksache|eingabe|vorlage|empfehlung|petitum|ausschuss|bezirksversammlung/i.test(s)) doubt = true
    else if (VOTE.test(s) && PASSED.test(REFERRED.test(s) ? s.replace(ASKED_FOR, " ") : s)) yes = true
  }
  const confirms = !petitum.trim() || (petitum.length < 300 && ONLY_CONFIRMS.test(petitum))
  if (no) return yes || doubt || !confirms ? "unclear" : "against"
  if (doubt) return "unclear"
  // A resolution written out is what gets passed. One that only confirms the committee needs the committee's vote.
  return yes || !confirms ? "for" : "unclear"
}
