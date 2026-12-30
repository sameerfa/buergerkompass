// The 104 Stadtteile of Hamburg by Bezirk. Used to decide whether a Bürgerschaft decision is
// "near" (names your Stadtteil) or in your Bezirk; anything else is city-wide.
export const STADTTEILE: Record<string, string[]> = {
  "Hamburg-Mitte": [
    "Hamburg-Altstadt", "HafenCity", "Neustadt", "St. Pauli", "St. Georg", "Hammerbrook", "Borgfelde", "Hamm", "Horn",
    "Billstedt", "Billbrook", "Rothenburgsort", "Veddel", "Wilhelmsburg", "Kleiner Grasbrook", "Steinwerder", "Waltershof",
    "Finkenwerder", "Neuwerk",
  ],
  Altona: [
    "Altona-Altstadt", "Sternschanze", "Altona-Nord", "Ottensen", "Bahrenfeld", "Groß Flottbek", "Othmarschen", "Lurup",
    "Osdorf", "Nienstedten", "Blankenese", "Iserbrook", "Sülldorf", "Rissen",
  ],
  Eimsbüttel: ["Eimsbüttel", "Rotherbaum", "Harvestehude", "Hoheluft-West", "Lokstedt", "Niendorf", "Schnelsen", "Eidelstedt", "Stellingen"],
  "Hamburg-Nord": [
    "Hoheluft-Ost", "Eppendorf", "Groß Borstel", "Alsterdorf", "Winterhude", "Uhlenhorst", "Hohenfelde", "Barmbek-Süd",
    "Dulsberg", "Barmbek-Nord", "Ohlsdorf", "Fuhlsbüttel", "Langenhorn",
  ],
  Wandsbek: [
    "Eilbek", "Wandsbek", "Marienthal", "Jenfeld", "Tonndorf", "Farmsen-Berne", "Bramfeld", "Steilshoop", "Wellingsbüttel",
    "Sasel", "Poppenbüttel", "Hummelsbüttel", "Lemsahl-Mellingstedt", "Duvenstedt", "Wohldorf-Ohlstedt", "Bergstedt",
    "Volksdorf", "Rahlstedt",
  ],
  Bergedorf: [
    "Lohbrügge", "Bergedorf", "Curslack", "Altengamme", "Neuengamme", "Kirchwerder", "Ochsenwerder", "Reitbrook", "Allermöhe",
    "Billwerder", "Moorfleet", "Tatenberg", "Spadenland", "Neuallermöhe",
  ],
  Harburg: [
    "Harburg", "Neuland", "Gut Moor", "Wilstorf", "Rönneburg", "Langenbek", "Sinstorf", "Marmstorf", "Eißendorf", "Heimfeld",
    "Moorburg", "Altenwerder", "Hausbruch", "Neugraben-Fischbek", "Francop", "Neuenfelde", "Cranz",
  ],
}

export const ALL_PLACES: string[] = [...Object.keys(STADTTEILE), ...Object.values(STADTTEILE).flat()]

export const isStadtteil = (name: string): boolean => Object.values(STADTTEILE).some((l) => l.includes(name))

export function bezirkOf(place: string): string | null {
  if (place in STADTTEILE) return place
  for (const [b, list] of Object.entries(STADTTEILE)) if (list.includes(place)) return b
  return null
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-zäöüß]/g, "")

/**
 * How close a decision is to someone: "near" if it names their Stadtteil, "bezirk" if it names their
 * Bezirk or another Stadtteil in it, otherwise "city". Places come from the paper, never guessed from seats.
 */
export function scopeFor(places: string[], me: { bezirk: string | null; stadtteil: string | null }): "near" | "bezirk" | "city" {
  if (me.stadtteil && places.some((p) => norm(p) === norm(me.stadtteil!))) return "near"
  if (me.bezirk && places.some((p) => bezirkOf(p) === me.bezirk)) return "bezirk"
  return "city"
}
