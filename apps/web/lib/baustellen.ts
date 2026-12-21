// Baustellen page: construction sites and Bebauungspläne of the Bezirk, nearest first. Pure, so it can be tested.
import type { ListItem } from "@workspace/shared-kernel"

import type { Projekte } from "@/lib/overview"

/** Few enough pins that the small map stays readable; everything is in the list underneath. */
export const MAP_PINS = 25

export type Baustellen = {
  /** Being built or about to be: nearest first. */
  works: ListItem[]
  /** Bebauungspläne still being planned: nearest first. */
  plans: ListItem[]
  stand: string | null
}

/** Construction work: Bauweiser sites ("bs:") and roadworks from the police traffic reports ("vm:"). */
export const isWorks = (i: ListItem) => i.id.startsWith("bs:") || i.id.startsWith("vm:")

const near = (a: ListItem, b: ListItem) => (a.distanceM ?? Number.POSITIVE_INFINITY) - (b.distanceM ?? Number.POSITIVE_INFINITY)

export function baustellenOf(d: Projekte): Baustellen {
  const works = d.items.filter((i) => isWorks(i) && (i.step === "umsetzung" || i.step === "beratung")).sort(near)
  const plans = d.items.filter((i) => i.id.startsWith("bp:") && i.step === "beratung").sort(near)
  return { works, plans, stand: d.stand }
}

/** The pins for the map: the nearest ones that have a place. */
export function pinsOf(list: ListItem[], max = MAP_PINS): ListItem[] {
  return list.filter((i) => i.point).slice(0, max)
}
