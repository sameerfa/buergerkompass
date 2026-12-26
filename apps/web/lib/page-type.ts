// The seven kinds of detail page (docs/DESIGN.md, "Detail page"): what a reader wants to know decides, not the
// official paper type. A "Mitteilungsvorlage" can be a citizen's request, a traffic order or a report. Pure, so it can be tested.
import type { DetailView, ListItem } from "@workspace/shared-kernel"

import { isOver } from "./phase"

export type PageType = "entscheidung" | "anliegen" | "frage" | "baustelle" | "regel" | "bplan" | "bericht"

/** Pages where something still moves: fixed steps, or the time until roadworks end. The others are finished when they appear. */
const MOVES = new Set<PageType>(["entscheidung", "anliegen", "bplan", "baustelle"])

const factOf = (v: DetailView, label: string) => v.facts.find((f) => f.label.de === label)?.value.de ?? ""

/** The official title as bv-hh writes it into the page's address: it stays readable when the shown title is a plain one. */
export function slugOf(id: string): string {
  return id.match(/\/documents\/([^/?#]+)/)?.[1]?.toLowerCase() ?? ""
}

const ORDER = /strassenverkehrsbehoerdliche/
const REQUEST = /^(?:buerger(?:innen)?-?)?eingabe(?:-|$)/
/** Someone from outside is invited or asked to report to a committee. */
const INVITED = /^(?:referent|referierend)|^einladung-/
/** Papers that ask for money or a vote, though filed as an update by the office. */
const ASKS_FOR_VOTE = /^antrag-auf-/

export function pageTypeOf(v: DetailView): PageType | null {
  if (v.ref.domain === "projects") return v.ref.id.startsWith("bp:") ? "bplan" : "baustelle"
  if (v.ref.domain === "parliament") return "entscheidung"
  if (v.ref.domain !== "decisions") return null
  const slug = slugOf(v.ref.id)
  if (ORDER.test(slug)) return "regel"
  if (REQUEST.test(slug) || /^Eingabe/i.test(factOf(v, "Offizielle Bezeichnung"))) return "anliegen"
  if (v.step === "fragen" || INVITED.test(slug)) return "frage"
  if (v.step || ASKS_FOR_VOTE.test(slug)) return "entscheidung"
  return "bericht"
}

/** A question is finished once it is answered. */
export function isAnswered(v: DetailView): boolean {
  return Boolean(v.timeline?.some((s) => s.state !== "later" && /^(Beantwortet|Stellungnahme)/.test(s.label.de)))
}

/** Whether "Beobachten" makes sense: something can still happen. Turned down, withdrawn or closed is over. */
export function canStillMove(v: DetailView): boolean {
  const type = pageTypeOf(v)
  return type === null || (MOVES.has(type) && !isOver(v)) || (type === "frage" && !isAnswered(v))
}

/** Who sits on which committee: council housekeeping, no news for residents. Never a page or a row of its own. */
const FILLER = "(?:(?:im|in|des|der|dem|den|von|fuer|eines|einer|und|staendige[a-z]*|stellvertret[a-z]*|mitglied[a-z]*)-)*"
const HOUSEKEEPING = new RegExp(
  `ausschuss-?(?:um|neu)?(?:benennung|besetzung)|(?:benennung|besetzung)(?:en)?-${FILLER}[a-z]*aussch(?:uss|uesse)|ausschussmitglied|ausschussvorsitz|^wahl-${FILLER}mitglied`
)

export function isHousekeeping(i: ListItem): boolean {
  return i.view.ref.domain === "decisions" && HOUSEKEEPING.test(slugOf(i.view.ref.id))
}
