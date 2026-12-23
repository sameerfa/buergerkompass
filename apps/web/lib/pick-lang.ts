import type { Lang } from "@workspace/shared-kernel"

/**
 * The language to start in: what was picked in the app, else what the phone asks for (Accept-Language).
 * Whoever has German anywhere before English gets German; anyone else is better off with English than with German.
 */
export function pickLang(picked: string | undefined, accept: string | null): Lang {
  if (picked === "de" || picked === "en") return picked
  if (!accept) return "de"
  const wanted = accept
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=")
      return { lang: (tag ?? "").toLowerCase().split("-")[0], q: q ? Number(q) : 1 }
    })
    .sort((a, b) => b.q - a.q)
  const first = wanted.find((w) => w.lang === "de" || w.lang === "en")
  return first?.lang === "de" ? "de" : "en"
}
