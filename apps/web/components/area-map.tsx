"use client"

import { useTheme } from "next-themes"
import type { ListItem, Stage } from "@workspace/shared-kernel"

import { Map, MapControls, MapMarker, MarkerContent } from "@workspace/ui/components/map"
import { useApp } from "@/components/providers"

const DOT: Record<Stage, string> = {
  planned: "bg-stage-planned-dot",
  underway: "bg-stage-underway-dot",
  done: "bg-stage-done-dot",
}

export function AreaMap({ items, home, zoom = 13.2 }: { items: ListItem[]; home: { lat: number; lon: number }; zoom?: number }) {
  const { openSheet, t, m } = useApp()
  const { resolvedTheme } = useTheme()
  const pins = items.filter((i) => i.point && i.stage).slice(0, 80)

  return (
    <div className="flex flex-col gap-2">
      <div className="h-64 overflow-hidden rounded-xl border">
        <Map center={[home.lon, home.lat]} zoom={zoom} theme={resolvedTheme === "dark" ? "dark" : "light"}>
          <MapControls showZoom />
          <MapMarker longitude={home.lon} latitude={home.lat}>
            <MarkerContent>
              <div className="flex size-6 items-center justify-center rounded-full border-2 border-white bg-foreground text-[10px] font-bold text-background shadow">
                {m.youAreHere}
              </div>
            </MarkerContent>
          </MapMarker>
          {pins.map((p) => (
            <MapMarker key={p.id} longitude={p.point!.lon} latitude={p.point!.lat} onClick={() => openSheet({ ...p.view, stage: p.view.stage ?? p.stage })}>
              <MarkerContent>
                <button
                  type="button"
                  aria-label={t(p.short) || p.view.title}
                  className="flex size-11 items-center justify-center"
                >
                  <span className={`block size-4 rounded-full border-2 border-white shadow ${DOT[p.stage!]}`} />
                </button>
              </MarkerContent>
            </MapMarker>
          ))}
        </Map>
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {(Object.keys(DOT) as Stage[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`block size-2.5 rounded-full ${DOT[s]}`} />
            {m.legend[s]}
          </span>
        ))}
      </div>
    </div>
  )
}
