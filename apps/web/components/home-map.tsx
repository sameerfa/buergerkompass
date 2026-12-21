"use client"

import Link from "next/link"
import { useTheme } from "next-themes"

import { Map, MapMarker, MarkerContent } from "@workspace/ui/components/map"
import { useApp } from "@/components/providers"
import type { Overview } from "@/lib/overview"

/**
 * The Baustellen section on the home screen (agreed 19.12.2026): just a small map with your address and
 * the nearest places. It doesn't move, so scrolling the page never gets caught in it; a tap opens the
 * Baustellen page with the real map and the list.
 */
export function HomeMap({
  pins,
  home,
  label,
  showHome = true,
  zoom = 13.4,
}: {
  pins: Overview["bauPins"]
  home: { lat: number; lon: number }
  label: string
  showHome?: boolean
  zoom?: number
}) {
  const { m } = useApp()
  const { resolvedTheme } = useTheme()
  return (
    <Link href="/baustellen" aria-label={label} className="relative block h-40 overflow-hidden rounded-2xl border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <Map center={[home.lon, home.lat]} zoom={zoom} interactive={false} theme={resolvedTheme === "dark" ? "dark" : "light"}>
          {/* Only a Bezirk picked: the centre is the Bezirksamt, not you. */}
          {showHome ? (
            <MapMarker longitude={home.lon} latitude={home.lat}>
              <MarkerContent>
                <div className="flex size-6 items-center justify-center rounded-full border-2 border-white bg-foreground text-[10px] font-bold text-background shadow">
                  {m.youAreHere}
                </div>
              </MarkerContent>
            </MapMarker>
          ) : null}
          {pins.map((p, i) => (
            <MapMarker key={i} longitude={p.lon} latitude={p.lat}>
              <MarkerContent>
                <span className={`block size-3.5 border-2 border-white shadow ${p.plan ? "rounded-sm bg-stage-planned-dot" : "rounded-full bg-stage-underway-dot"}`} />
              </MarkerContent>
            </MapMarker>
          ))}
        </Map>
      </div>
    </Link>
  )
}
