// When to offer "add the app to your phone". Pure, so it can be tested.

/** "prompt": the browser can install it with one tap (Android, desktop Chrome). "ios": only by hand, via Share. */
export type InstallWay = "prompt" | "ios" | null

/** What the phone remembers: how often the bar was closed, and when last (ms). */
export type Closed = { times: number; at: number }

/** Closed once: asked again after this long. Closed twice: never again (Profil keeps the way in). */
export const ASK_AGAIN_MS = 30 * 24 * 60 * 60 * 1000
/** First visit: look around first. Later visits: soon. */
export const delayMs = (visits: number) => (visits > 1 ? 3_000 : 20_000)

export function installWay(o: { standalone: boolean; hasPrompt: boolean; userAgent: string; touchPoints: number }): InstallWay {
  if (o.standalone) return null
  if (o.hasPrompt) return "prompt"
  // iPads say they are a Mac; only the touch points give them away.
  const ios = /iPhone|iPad|iPod/.test(o.userAgent) || (/Macintosh/.test(o.userAgent) && o.touchPoints > 1)
  // Browsers inside other apps (Instagram, WhatsApp …) can't add to the home screen; they leave out "Safari/".
  return ios && /Safari\//.test(o.userAgent) ? "ios" : null
}

export function mayAsk(closed: Closed | null, now: number): boolean {
  if (!closed) return true
  return closed.times < 2 && now - closed.at >= ASK_AGAIN_MS
}
