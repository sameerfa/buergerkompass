"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarClock, ChevronRight, Clock, MapPin, MessageCircle } from "lucide-react"
import { addDaysIso, todayIso, type ListItem, type NextUp, type Scope, type Stage } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { AreaMap, DOT } from "@/components/area-map"
import { InfiniteRows, ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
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
  const joinData = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`)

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

  const join = joinData.data
  const joinTotal = join ? join.live.length + join.plans.length : 0
  const count = (c: Category) => (c === "all" ? total : lists[c].length)
  const open = (it: ListItem) => openSheet({ ...it.view, stage: it.view.stage ?? it.stage })

  return (
    <div className="flex flex-col gap-4">
      <h1 className="sr-only">{m.projTitle}</h1>

      {/* Where + how far: one row instead of a title, a sentence and a dropdown. */}
      <div className="flex items-center gap-2">
        <p className="flex min-w-0 flex-1 items-center gap-1.5 font-semibold">
          <MapPin aria-hidden className="size-4 shrink-0 text-primary" />
          <span className="truncate">{a.street}</span>
        </p>
        <ToggleGroup
          type="single"
          value={scope}
          aria-label={m.scopeAria}
          onValueChange={(v) => v && setScope(v as Scope)}
          className="rounded-xl bg-secondary p-1"
          spacing={1}
        >
          {SCOPES.map((s) => (
            <ToggleGroupItem
              key={s}
              value={s}
              aria-label={m.scope[s]}
              className="min-h-11 rounded-lg px-2.5 text-sm text-muted-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm"
            >
              {m.scopeShort[s]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      {stale ? <StaleNote /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <>
          {/* The one thing to act on comes first. Neutral: only counts, no project singled out. */}
          {join && joinTotal > 0 ? (
            <Link
              href="/mitreden"
              className="flex min-h-16 items-center gap-3 rounded-2xl bg-primary px-4 py-3 text-primary-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-foreground/15">
                <MessageCircle className="size-5" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold">{m.joinCount(join.live.length, join.plans.length)}</span>
                <span className="text-sm opacity-90">{m.joinCta}</span>
              </span>
              <ChevronRight aria-hidden className="size-5" />
            </Link>
          ) : null}

          {/* Stage chips with counts double as the map legend; the period sits at the end. */}
          <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
            <ToggleGroup
              type="single"
              value={category}
              aria-label={m.categoryAria}
              onValueChange={(v) => v && setCategory(v as Category)}
              spacing={2}
              className="flex-none"
            >
              {CATEGORIES.map((c) => (
                <ToggleGroupItem
                  key={c}
                  value={c}
                  data-empty={c !== "all" && count(c) === 0 ? "" : undefined}
                  className="h-10 min-h-11 flex-none gap-1.5 rounded-full border bg-card px-3.5 text-sm data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background data-[empty]:data-[state=off]:border-dashed data-[empty]:data-[state=off]:text-muted-foreground"
                >
                  {c in DOT ? <span aria-hidden className={`size-2.5 rounded-full ${DOT[c as Stage]}`} /> : null}
                  {m.category[c]}
                  <span className="tabular-nums opacity-70">{count(c)}</span>
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="size-11 shrink-0 rounded-full" aria-label={`${m.timeAria}: ${m.time[period]}`}>
                  <Clock aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-64">
                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{m.timeHint}</DropdownMenuLabel>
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

          <AreaMap items={mapItems} home={{ lat: a.lat, lon: a.lon }} zoom={scope === "near" ? 13.4 : scope === "bezirk" ? 12 : 10.5} />

          {data.nextUp.length ? (
            <Section title={m.nextTitle}>
              <ul className="flex flex-col">
                {data.nextUp.slice(0, 3).map((n) => {
                  const it = items.find((i) => i.id === n.ref)
                  return (
                    <li key={n.ref + n.date}>
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-start gap-2 py-1.5 text-left text-sm underline-offset-4 hover:underline"
                        onClick={() => it && open(it)}
                      >
                        <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                        {t(n.text)}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </Section>
          ) : null}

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
                  <Section key={c} title={m.sectionTitle[c]} hint={hints[c]} count={lists[c].length}>
                    <ListRows items={lists[c].slice(0, PREVIEW)} />
                    {lists[c].length > PREVIEW ? (
                      <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => setCategory(c)}>
                        {m.showAll(lists[c].length)}
                        <ChevronRight aria-hidden />
                      </Button>
                    ) : null}
                  </Section>
                ) : null
              )
            : (
              <Section title={m.sectionTitle[category]} hint={hints[category]} count={lists[category].length}>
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
