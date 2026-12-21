// "Was heißt das für dich?" on every matter page (design decision 17.12.2026: a required block).
// Pure, so it can be tested: which heading and which text the sheet shows, also when no text was written.
import { forYouLabelOf, type DetailView, type Localized } from "@workspace/shared-kernel"

/** Pages about a matter or a place: the block is always there. Grants, people and quiz pages have none. */
const MATTER_DOMAINS = new Set(["projects", "decisions", "parliament"])

export type ForYouBlock = { label: Localized; text: Localized; /** No text from the source or the draft: shown quieter. */ fallback: boolean }

const DEFAULT_LABEL: Localized = { de: "Was heißt das für dich?", en: "What does it mean for you?" }

/** A question to the administration (Anfrage) changes nothing by itself. */
function isQuestion(v: DetailView): boolean {
  return v.facts.some((f) => f.label.de === "Art" && /anfrage|frage/i.test(f.value.de))
}

export function forYouOf(v: DetailView): ForYouBlock | null {
  if (!MATTER_DOMAINS.has(v.ref.domain)) return null
  const label = v.forYouLabel ?? forYouLabelOf(v.step) ?? DEFAULT_LABEL
  if (v.forYou) return { label, text: v.forYou, fallback: false }
  if (isQuestion(v))
    return {
      label: DEFAULT_LABEL,
      text: { de: "Direkt ändert sich für dich nichts. Eine Anfrage holt Antworten von der Verwaltung.", en: "Nothing changes for you directly. A question asks the administration for answers." },
      fallback: true,
    }
  if (v.step === "fertig")
    return {
      label,
      text: { de: "Was sich dadurch für dich geändert hat, steht nicht in der Quelle.", en: "The source doesn't say what has changed for you." },
      fallback: true,
    }
  return {
    label: DEFAULT_LABEL,
    text: { de: "Was das konkret für deinen Alltag heißt, steht nicht in den Unterlagen. Mehr steht in der Quelle.", en: "The papers don't say what this means for your daily life. The source has more." },
    fallback: true,
  }
}
