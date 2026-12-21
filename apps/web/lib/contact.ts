// Feedback and contact (agreed 19.12.2026): plain e-mail, no form service. Pure, so it can be tested.

/** Gmail addresses can't have an umlaut: "bürgerkompass" is written "buergerkompass". */
export const CONTACT_EMAIL = "buergerkompass@gmail.com"

export type ContactKind = "frage" | "idee" | "fehler" | "kooperation"

const SUBJECT: Record<ContactKind, string> = {
  frage: "Frage",
  idee: "Idee für den Bürgerkompass",
  fehler: "Fehler gefunden",
  kooperation: "Zusammenarbeit",
}

/**
 * A mailto link with subject and the start of the text filled in. `context` lines (Bezirk, page, the
 * matter's title) go below a divider, so people write first and we still know where they were.
 */
export function mailto(kind: ContactKind, context: (string | null | undefined)[] = []): string {
  const ctx = context.filter((c): c is string => Boolean(c && c.trim()))
  const body = ["Hallo Bürgerkompass-Team,", "", "", ...(ctx.length ? ["", "––––", ...ctx] : [])].join("\n")
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Bürgerkompass: ${SUBJECT[kind]}`)}&body=${encodeURIComponent(body)}`
}

/** The one-time "Was fehlt dir?" card shows from this visit on, until it is closed. */
export const FEEDBACK_CARD_VISIT = 3
