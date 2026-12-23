// "Enter your address" from inside the app: to the address field and back to where the reader was. Pure, so it can be tested.

const HOME = "/projekte"
/** Screens of our own, with an open sheet at most (?blatt=… / ?quelle=…). Anything else in a link is ignored. */
const OWN = /^\/(projekte|baustellen|mitreden|verstehen|parteien|steuergeld|profil)(\?(blatt|quelle)=[^#\s]+)?$/

/** The start screen, coming back to `path` once there is an address. The area picked before stays until then. */
export function startFor(path: string): string {
  return `/start?zu=${encodeURIComponent(path)}`
}

/** Where the start screen goes when it is done, and whether the reader came for the address field. */
export function returnTo(search: string): { path: string; asked: boolean } {
  const to = new URLSearchParams(search).get("zu")
  return to && OWN.test(to) ? { path: to, asked: true } : { path: HOME, asked: false }
}
