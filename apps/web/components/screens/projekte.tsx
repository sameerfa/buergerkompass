"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarClock, ChevronDown, ChevronRight, Clock, MessageCircle } from "lucide-react"
import { addDaysIso, todayIso, type ListItem, type NextUp, type Scope } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@workspace/ui/components/item"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { AreaMap } from "@/components/area-map"
import { InfiniteRows, ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }
type JoinData = { live: ListItem[]; plans: ListItem[] }

const SCOPES: Scope[] = ["near", "bezirk", "city"]
type Category = "all" | "planned" | "underway" | "done" | "papers"
const CATEGORIES: Category[] = ["all", "planned", "underway", "done", "papers"]
type Period = "30" | "180" | "365" | "all"
const PERIODS: Period[] = ["30", "180", "365", "all"]
/** In the "Alles" view each section shows this many, with a link to see the whole category. */
const PREVIEW = 5

export function ProjekteScreen() {
  const { area, m, t, openSheet } = useApp()
  const [scope, setScope] = React.useState<Scope>("near")
  const [category, setCategory] = React.useState<Category>("all")
  const [period, setPeriod] = React.useState<Period>("365")
  const a = area!
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/projekte?${areaQuery(a, { scope })}`)
  const join = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`)

  // Running projects and plans in progress always show; the period filters papers and finished work.
  const cutoff = period === "all" ? "" : addDaysIso(todayIso(), -Number(period))
  const inPeriod = (i: ListItem) => !cutoff || i.ongoing || !i.date || i.date >= cutoff
  const items = data?.items ?? []
  const lists: Record<Exclude<Category, "all">, ListItem[]> = {
    planned: items.filter((i) => i.stage === "planned"),
    underway: items.filter((i) => i.stage === "underway"),
    done: items.filter((i) => i.stage === "done").filter(inPeriod),
    papers: (data?.papers ?? []).filter(inPeriod),
  }
  const hints: Record<Exclude<Category, "all">, string> = {
    planned: m.plannedHint,
    underway: m.worksHint,
    done: m.doneHint,
    papers: m.papersHint,
  }
  const total = lists.planned.length + lists.underway.length + lists.done.length + lists.papers.length
  const mapItems = category === "all" || category === "papers" ? [...lists.planned, ...lists.underway, ...lists.done] : lists[category]

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3">
        <ScreenHeader title={m.projTitle} sub={m.projSub(a.street)} />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="min-h-11 shrink-0" aria-label={m.scopeAria}>
              {m.scope[scope]}
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuRadioGroup value={scope} onValueChange={(v) => setScope(v as Scope)}>
              {SCOPES.map((s) => (
                <DropdownMenuRadioItem key={s} value={s} className="min-h-11">
                  {m.scope[s]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="flex flex-col gap-2">
        <ToggleGroup
          type="single"
          variant="outline"
          value={category}
          aria-label={m.categoryAria}
          onValueChange={(v) => v && setCategory(v as Category)}
          className="flex w-full flex-wrap justify-start"
        >
          {CATEGORIES.map((c) => (
            <ToggleGroupItem key={c} value={c} className="min-h-11 flex-none px-3">
              {m.category[c]}
              {c !== "all" && data ? <span className="text-muted-foreground tabular-nums">{lists[c].length}</span> : null}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="min-h-11" aria-label={m.timeAria}>
                <Clock aria-hidden />
                {m.time[period]}
                <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuRadioGroup value={period} onValueChange={(v) => setPeriod(v as Period)}>
                {PERIODS.map((p) => (
                  <DropdownMenuRadioItem key={p} value={p} className="min-h-11">
                    {m.time[p]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <p className="text-xs text-muted-foreground">{m.timeHint}</p>
      </div>

      {stale ? <StaleNote /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <>
          {data.nextUp.length ? (
            <Card className="gap-3 py-4">
              <CardHeader className="px-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarClock aria-hidden className="size-4" />
                  {m.nextTitle}
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-1 px-4">
                {data.nextUp.map((n) => {
                  const it = items.find((i) => i.id === n.ref)
                  return (
                    <button
                      key={n.ref + n.date}
                      type="button"
                      className="min-h-11 text-left text-sm underline-offset-4 hover:underline"
                      onClick={() => it && openSheet(it.view)}
                    >
                      {t(n.text)}
                    </button>
                  )
                })}
              </CardContent>
            </Card>
          ) : null}

          {join.data ? (
            <Item asChild variant="outline" className="bg-act-bg">
              <Link href="/mitreden">
                <ItemMedia variant="icon" className="bg-background text-act">
                  <MessageCircle aria-hidden />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>{m.joinNow}</ItemTitle>
                  <ItemDescription>{m.joinTeaser(join.data.live.length, join.data.plans.length)}</ItemDescription>
                </ItemContent>
                <ItemActions>
                  <ChevronRight aria-hidden />
                </ItemActions>
              </Link>
            </Item>
          ) : null}

          <AreaMap items={mapItems} home={{ lat: a.lat, lon: a.lon }} zoom={scope === "near" ? 13.4 : scope === "bezirk" ? 12 : 10.5} />

          {total === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyDescription>{m.empty}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}

          {category === "all"
            ? (["planned", "underway", "done", "papers"] as const).map((c) =>
                lists[c].length ? (
                  <Section key={c} title={m.category[c]} hint={hints[c]}>
                    <ListRows items={lists[c].slice(0, PREVIEW)} />
                    {lists[c].length > PREVIEW ? (
                      <Button variant="outline" className="min-h-11 self-start" onClick={() => setCategory(c)}>
                        {m.showAll(lists[c].length)}
                        <ChevronRight aria-hidden />
                      </Button>
                    ) : null}
                  </Section>
                ) : null
              )
            : (
              <Section title={m.category[category]} hint={hints[category]}>
                {lists[category].length ? (
                  <InfiniteRows items={lists[category]} />
                ) : (
                  <Empty className="border">
                    <EmptyHeader>
                      <EmptyDescription>{m.empty}</EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                )}
              </Section>
            )}

          <Stand iso={data.stand} />
        </>
      ) : null}
    </div>
  )
}
