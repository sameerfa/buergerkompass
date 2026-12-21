"use client"

import { FileText } from "lucide-react"
import { useTheme } from "next-themes"
import type { ListItem, Stage } from "@workspace/shared-kernel"

import { Map, MapControls, MapMarker, MarkerContent } from "@workspace/ui/components/map"
import { MapGuard } from "@/components/map-guard"
import { useApp } from "@/components/providers"

/** Stage dot colours, shared with the stage chips on the Projekte screen (they double as the legend). */
export const DOT: Record<Stage, string> = {
  planned: "bg-stage-planned-dot",
  underway: "bg-stage-underway-dot",
  done: "bg-stage-done-dot",
}

/** More pins than this make the small map unreadable; the rest stay in the list. */
export const MAX_PINS = 80

/**
 * Pins for the items that have a location: projects as a stage dot, council papers that name a
 * street as a small document at that street. Items without a location are counted in a line
 * under the map, so the map never silently drops any.
 */
export function AreaMap({ items, home, zoom = 13.2, showHome = true }: { items: ListItem[]; home: { lat: number; lon: number }; zoom?: number; showHome?: boolean }) {
  const { openSheet, t, m } = useApp()
  const { resolvedTheme } = useTheme()
  const placed = items.filter((i) => i.point)
  const pins = placed.slice(0, MAX_PINS)
  const off = items.length - placed.length
  const papers = pins.some((p) => !p.stage)

  return (
    <div className="flex flex-col gap-2">
      <MapGuard fallback={<p className="bg-secondary px-3 py-2.5 text-[15px]">{m.mapFail}</p>}>
        <div className="-mx-5 h-64 overflow-hidden border-y">
        <Map center={[home.lon, home.lat]} zoom={zoom} theme={resolvedTheme === "dark" ? "dark" : "light"}>
          <MapControls showZoom />
          {showHome ? (
            <MapMarker longitude={home.lon} latitude={home.lat}>
              <MarkerContent>
                <div className="flex size-6 items-center justify-center rounded-full border-2 border-white bg-asphalt text-[10px] font-semibold text-asphalt-foreground">
                  {m.youAreHere}
                </div>
              </MarkerContent>
            </MapMarker>
          ) : null}
          {pins.map((p) => (
            <MapMarker key={p.id} longitude={p.point!.lon} latitude={p.point!.lat} onClick={() => openSheet({ ...p.view, stage: p.view.stage ?? p.stage })}>
              <MarkerContent>
                <button
                  type="button"
                  aria-label={t(p.short) || p.view.title}
                  className="flex size-11 items-center justify-center"
                >
                  {p.stage ? (
                    <span className={`block size-4 border-2 border-white ${p.stage === "planned" ? "" : "rounded-full"} ${DOT[p.stage]}`} />
                  ) : (
                    <span className="flex size-5 items-center justify-center border-2 border-white bg-asphalt text-asphalt-foreground">
                      <FileText aria-hidden className="size-3" strokeWidth={2.25} />
                    </span>
                  )}
                </button>
              </MarkerContent>
            </MapMarker>
          ))}
        </Map>
        </div>
      </MapGuard>
      {papers ? (
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span aria-hidden className="flex size-4 flex-none items-center justify-center bg-foreground text-background">
            <FileText className="size-2.5" strokeWidth={2.25} />
          </span>
          {m.mapPapers}
        </p>
      ) : null}
      {off > 0 ? <p className="text-sm text-muted-foreground">{m.mapOff(off, items.length)}</p> : null}
      {placed.length > MAX_PINS ? <p className="text-sm text-muted-foreground">{m.mapCap(MAX_PINS)}</p> : null}
    </div>
  )
}
