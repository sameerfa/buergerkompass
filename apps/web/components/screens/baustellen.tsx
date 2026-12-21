"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { isDistrictOnly } from "@workspace/shared-kernel"

import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { AreaMap } from "@/components/area-map"
import { ListRows } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { MAP_PINS, pinsOf, type Baustellen } from "@/lib/baustellen"
import { areaQuery, useScreen } from "@/lib/use-screen"

const CHIP =
  "h-10 min-h-11 flex-none gap-1.5 rounded-full border bg-card px-3.5 text-sm data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"

/**
 * Baustellen und Bebauungspläne (agreed 19.12.2026): the one place where a map helps, because the
 * question is "is it on my way?". A small map with the nearest pins only, the full list underneath.
 */
export function BaustellenScreen() {
  const { area, m } = useApp()
  const [tab, setTab] = React.useState<"works" | "plans">("works")
  const a = area!
  const { data, error, loading, stale, reload } = useScreen<Baustellen>(`/api/screens/baustellen?${areaQuery(a)}`)
  const list = data ? data[tab] : []
  const pins = pinsOf(list)

  return (
    <div className="flex flex-col gap-4">
      <Link href="/projekte" className="-ml-1 flex min-h-11 items-center gap-1.5 self-start px-1 text-sm text-muted-foreground">
        <ArrowLeft aria-hidden className="size-4" />
        {m.tabs.projekte}
      </Link>
      <ScreenHeader title={m.bauTitle} sub={m.bauSub} />
      {stale ? <StaleNote /> : null}
      {error && !data ? <ScreenError onRetry={reload} /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {data ? (
        <>
          <ToggleGroup type="single" value={tab} onValueChange={(v) => v && setTab(v as "works" | "plans")} spacing={2} aria-label={m.bauTitle} className="flex-none">
            <ToggleGroupItem value="works" className={CHIP}>
              {m.bauWorks}
              <span className="tabular-nums opacity-70">{data.works.length}</span>
            </ToggleGroupItem>
            <ToggleGroupItem value="plans" className={CHIP}>
              {m.bauPlans}
              <span className="tabular-nums opacity-70">{data.plans.length}</span>
            </ToggleGroupItem>
          </ToggleGroup>
          {list.length ? (
            <>
              {pins.length ? <AreaMap items={pins} home={{ lat: a.lat, lon: a.lon }} showHome={!isDistrictOnly(a)} zoom={isDistrictOnly(a) ? 11.5 : undefined} /> : null}
              {list.filter((i) => i.point).length > MAP_PINS ? <p className="-mt-2 text-xs text-muted-foreground">{m.bauMapNearest(MAP_PINS)}</p> : null}
              <ListRows items={list} />
            </>
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyDescription>{tab === "works" ? m.bauNoWorks : m.bauNoPlans}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          <Stand iso={data.stand} />
        </>
      ) : null}
    </div>
  )
}
