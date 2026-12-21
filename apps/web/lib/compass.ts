// The compass on the home screen: your address in the middle, places at their real direction. Pure, so it can be tested.
import { distanceM } from "@workspace/shared-kernel"

export type LatLon = { lat: number; lon: number }
export type Place = { id: string; label: string; point: LatLon; distanceM?: number }

/** Drawing area in SVG units; the component scales it to the screen width. */
export const FACE = { w: 390, h: 344, cx: 195, cy: 172, r: 154 } as const
/** Needle length; dots never come closer to the middle than this plus a gap. */
export const NEEDLE = 42
const DOT_MIN = 58
/** Radius of a place on the face: a disc with the topic icon in it. */
export const DISC = 13
/** Size of the labels (Barlow Condensed 17 px): a safe average, so labels rather keep more room than touch. */
const CHAR = 7.7
const LINE = 18

/** Outer ring → the two inner ones, all round numbers. */
const SCALES: [number, number, number][] = [
  [500, 250, 100],
  [1000, 500, 100],
  [2000, 1000, 250],
  [5000, 2000, 500],
  [10000, 5000, 1000],
  [30000, 10000, 3000],
]

/** Direction from a to b in degrees, 0 = north, 90 = east. */
export function bearing(a: LatLon, b: LatLon): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const dLon = rad(b.lon - a.lon)
  const y = Math.sin(dLon) * Math.cos(rad(b.lat))
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLon)
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360
}

const STREET =
  /(?:\p{Lu}[\p{L}-]*er\s)?\p{Lu}[\p{L}-]*(?:[Ss]tra(?:ß|ss)e|[Ss]tr\.|[Ww]eg|[Pp]latz|[Aa]llee|[Bb]rücke|[Dd]amm|[Cc]haussee|[Uu]fer|[Mm]arkt|[Pp]ark|[Ss]tieg|[Tt]wiete|[Rr]ing|[Kk]amp|[Rr]edder|[Tt]errassen)(?!\p{L})(?:\s\d+\s?[a-z]?(?!\p{L}|\d))?/gu

/** The street or place a title names, or null. The last one counts: "Bauwagenplatz in der Gaußstraße" is in the Gaußstraße. */
export const placeIn = (title: string): string | null => title.match(STREET)?.at(-1) ?? null

/** A few words that fit next to a dot: the street or place if the title names one, else its first words. */
export function shortPlace(title: string, max = 19): string {
  const plain = title.replace(/^(Bebauungsplan|Development plan)\s+/i, "")
  const hit = placeIn(plain)
  const text = (hit ?? plain.split(/[:–(]/)[0] ?? plain).replace(/stra(?:ß|ss)e(?!\p{L})/iu, (s) => (s[0] === "S" ? "Str." : "str.")).trim()
  if (text.length <= max) return text
  let out = ""
  for (const w of text.split(/\s+/)) {
    if ((out + " " + w).trim().length > max - 2) break
    out = `${out} ${w}`.trim()
  }
  return `${out || text.slice(0, max - 2)} …`
}

export type Dot = { id: string; x: number; y: number; angle: number; label: { text: string; x: number; y: number; anchor: "start" | "end" | "middle" } | null }
export type Face = { rings: { r: number; metres: number; x: number; y: number }[]; dots: Dot[] }

type Box = { x: number; y: number; w: number; h: number }
const hits = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const around = (x: number, y: number, w: number, h: number): Box => ({ x: x - w / 2, y: y - h / 2, w, h })

/**
 * Places at their true direction. The distance runs on a square-root scale: near things get the room,
 * far ones still fit. A label is only drawn where it touches nothing; the list under the compass has every name.
 */
export function layout(places: Place[], home: LatLon): Face {
  const far = Math.max(0, ...places.map((p) => p.distanceM ?? distanceM(home, p.point)))
  const scale = SCALES.find((s) => far <= s[0]) ?? SCALES[SCALES.length - 1]!
  const radius = (m: number) => FACE.r * Math.sqrt(Math.min(m, scale[0]) / scale[0])
  const at = (r: number, deg: number) => ({ x: FACE.cx + r * Math.sin((deg * Math.PI) / 180), y: FACE.cy - r * Math.cos((deg * Math.PI) / 180) })

  const dots: Dot[] = places.map((p) => {
    const angle = bearing(home, p.point)
    return { id: p.id, angle, ...at(Math.max(DOT_MIN, radius(p.distanceM ?? distanceM(home, p.point))), angle), label: null }
  })

  // The ring labels go where the fewest dots are.
  let ringAngle = 215
  let best = -1
  for (let a = 20; a < 345; a += 5) {
    const gap = Math.min(999, ...scale.flatMap((m) => dots.map((d) => Math.hypot(d.x - at(radius(m), a).x, d.y - at(radius(m), a).y))))
    if (gap > best + 0.5) [best, ringAngle] = [gap, a]
  }
  const rings = scale.map((metres) => ({ metres, r: radius(metres), ...at(radius(metres), ringAngle) }))

  const taken: Box[] = [
    ...rings.map((r) => around(r.x, r.y, 46, 18)),
    ...dots.map((d) => around(d.x, d.y, DISC * 2, DISC * 2)),
    around(FACE.cx, FACE.cy, NEEDLE * 1.5, NEEDLE * 1.5),
    around(FACE.cx, FACE.cy - FACE.r, 18, 18),
  ]
  const spots: { x: number; y: number }[] = []
  places.forEach((p, i) => {
    const d = dots[i]!
    // Several papers on one street share its middle: one label is enough.
    if (spots.some((s) => Math.hypot(s.x - d.x, s.y - d.y) < 10)) return
    spots.push(d)
    const w = p.label.length * CHAR
    const options = [
      { x: d.x + 18, y: d.y, anchor: "start" as const, left: d.x + 18 },
      { x: d.x - 18, y: d.y, anchor: "end" as const, left: d.x - 18 - w },
      { x: d.x, y: d.y + 24, anchor: "middle" as const, left: d.x - w / 2 },
      { x: d.x, y: d.y - 24, anchor: "middle" as const, left: d.x - w / 2 },
      { x: d.x - 6, y: d.y + 24, anchor: "start" as const, left: d.x - 6 },
      { x: d.x + 6, y: d.y + 24, anchor: "end" as const, left: d.x + 6 - w },
      { x: d.x - 6, y: d.y - 24, anchor: "start" as const, left: d.x - 6 },
      { x: d.x + 6, y: d.y - 24, anchor: "end" as const, left: d.x + 6 - w },
    ]
    for (const o of options) {
      const box = { x: o.left, y: o.y - LINE / 2, w, h: LINE }
      if (box.x < 6 || box.x + w > FACE.w - 6 || box.y < 2 || box.y + LINE > FACE.h - 2) continue
      if (taken.some((t) => hits(t, box))) continue
      taken.push(box)
      d.label = { text: p.label, x: o.x, y: o.y, anchor: o.anchor }
      return
    }
  })
  return { rings, dots }
}
