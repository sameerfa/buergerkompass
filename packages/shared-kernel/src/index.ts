// Shared kernel (PRD → Domain split → Kernel contracts).
// Every domain speaks these types; nothing else is shared between domains.

export type AreaKeyKind =
  | "bezirk"
  | "stadtteil"
  | "wk_bu"
  | "wk_bt"
  | "wk_bv"
  | "pk"
  | "school"
  | "finanzamt"

export type AreaKey = { kind: AreaKeyKind; id: string }

/** Computed by Area from geometry; inclusive filter. */
export type Scope = "near" | "bezirk" | "city"

/** Owned by Projects. */
export type Stage = "planned" | "underway" | "done"

export type SourceRef = { url: string; fetchedAt: string; licence?: string }

export type Localized = { de: string; en: string }

export type Lang = keyof Localized

export type Domain =
  | "projects"
  | "funding"
  | "decisions"
  | "participation"
  | "representation"

export type Ref = { domain: Domain; id: string }

export type StatusTone = "active" | "open" | "ending" | "neutral"

/** The bottom sheet contract: every domain maps its items to this, the UI renders only this. */
export type DetailView = {
  ref: Ref
  /** e.g. "Bebauungsplan · Hamm 3", "Zuschuss aus Steuergeld" */
  kind: Localized
  title: string
  status?: { label: Localized; tone: StatusTone }
  /** Funding adds this to Projects items, never a stage. */
  badges?: "grant"[]
  /** Editorial plain-language text. */
  about?: Localized
  /** Only when data supports it (display open, survey live). */
  forYou?: Localized
  /** Live participation only: rendered at the top of the sheet. */
  action?: { label: Localized; url: string }
  /** Labels phrased as plain questions. */
  facts: { label: Localized; value: Localized }[]
  /** Rendered last. */
  officialLink?: { url: string; owner: "city" | "official" | "portal"; pdf: boolean }
  sources: SourceRef[]
}

/** "In der Nähe" radius in metres (MVP: 1.5 km around the ~100 m rounded point). */
export const NEAR_RADIUS_M = 1500

/** Rounds a coordinate to ~100 m (3 decimals); the result is also the CDN cache key (ADR-004). */
export function roundPoint(lat: number, lon: number): { lat: number; lon: number } {
  return { lat: Math.round(lat * 1000) / 1000, lon: Math.round(lon * 1000) / 1000 }
}

export function t(text: Localized, lang: Lang): string {
  return text[lang]
}
