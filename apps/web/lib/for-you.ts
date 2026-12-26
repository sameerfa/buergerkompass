// "Was heißt das für dich?" only where there is something to say (decision 23.12.2026, replaces the required block of
// 17.12.2026). Pure, so it can be tested.
import { forYouLabelOf, type DetailView, type Localized } from "@workspace/shared-kernel"

/** Pages about a matter or a place. Grants, people and quiz pages have no such block. */
const MATTER_DOMAINS = new Set(["projects", "decisions", "parliament"])

export type ForYouBlock = { label: Localized; text: Localized }

const DEFAULT_LABEL: Localized = { de: "Was heißt das für dich?", en: "What does it mean for you?" }

/** Drafts written while the block was required open with this where nothing changes. */
const NOTHING = /^Direkt ändert sich für dich nichts/

export function forYouOf(v: DetailView): ForYouBlock | null {
  if (!MATTER_DOMAINS.has(v.ref.domain) || !v.forYou || NOTHING.test(v.forYou.de)) return null
  return { label: v.forYouLabel ?? forYouLabelOf(v.step) ?? DEFAULT_LABEL, text: v.forYou }
}
