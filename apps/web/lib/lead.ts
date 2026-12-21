// The big figure in front of a row: how far, how much, who, or when. Pure, so it can be tested.
import { formatDate, type Lang, type ListItem } from "@workspace/shared-kernel"

export type Lead = { big: string; small?: string }

const isDistance = (s: string) => /^(ca\.|approx\.)\s[\d.,]+\s(m|km)$/.test(s)

/** 187 → 200 m, 1240 → 1,2 km: the same steps as formatDistance in the shared kernel. */
export function distanceLead(metres: number, lang: Lang): Lead {
  if (metres < 950) return { big: String(Math.max(100, Math.round(metres / 100) * 100)), small: "m" }
  const km = metres >= 9500 ? Math.round(metres / 1000) : Math.round(metres / 100) / 10
  return { big: km.toLocaleString(lang === "de" ? "de-DE" : "en-GB"), small: "km" }
}

/** "438.735 €" → 438.735 / €, "10.092.460 €" → 10,1 / Mio. € (seven digits don't fit the column). */
export function amountLead(text: string, lang: Lang): Lead | null {
  if (!text.includes("€")) return null
  const n = Number(text.replace(/\D/g, ""))
  if (!n) return null
  if (n < 1_000_000) return { big: n.toLocaleString(lang === "de" ? "de-DE" : "en-GB"), small: "€" }
  const mio = (n / 1_000_000).toLocaleString(lang === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 1 })
  return { big: mio, small: lang === "de" ? "Mio. €" : "m €" }
}

/** This year: "18." / "Dez."; other years: "Dez." / "2025". */
export function dateLead(iso: string, today: string, lang: Lang): Lead {
  const thisYear = iso.slice(0, 4) === today.slice(0, 4)
  const [big, ...rest] = formatDate(iso, thisYear ? "dayShort" : "month")[lang].split(" ")
  return { big: big!, small: rest.join(" ") }
}

/** The lead of a row and the sub-line without what the lead already says. `by: "date"` for "what's new" lists. */
export function leadOf(item: ListItem, lang: Lang, today: string, by: "auto" | "date" = "auto"): { lead: Lead | null; sub: string } {
  const parts = (item.sub?.[lang] ?? "").split(" · ").filter(Boolean)
  const domain = item.view.ref.domain
  if (domain === "representation") {
    return item.party ? { lead: { big: item.party.replace(/^Die /, "") }, sub: parts.filter((p) => p !== item.party).join(" · ") } : { lead: null, sub: parts.join(" · ") }
  }
  if (domain === "funding") {
    const lead = amountLead(parts[0] ?? "", lang)
    return { lead, sub: (lead ? parts.slice(1) : parts).join(" · ") }
  }
  if (by === "auto" && item.distanceM !== undefined && Number.isFinite(item.distanceM)) {
    return { lead: distanceLead(item.distanceM, lang), sub: parts.filter((p) => !isDistance(p)).join(" · ") }
  }
  if (item.date) {
    const said = new Set((["day", "month", "dayShort"] as const).map((s) => formatDate(item.date!, s)[lang]))
    return { lead: dateLead(item.date, today, lang), sub: parts.filter((p) => !said.has(p)).join(" · ") }
  }
  return { lead: null, sub: parts.join(" · ") }
}
