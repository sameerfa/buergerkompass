"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarClock, ChevronDown, ChevronRight, MessageCircle } from "lucide-react"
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
import { AreaMap } from "@/components/area-map"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }
type JoinData = { live: ListItem[]; plans: ListItem[] }

const SCOPES: Scope[] = ["near", "bezirk", "city"]

export function ProjekteScreen() {
  const { area, m, t, openSheet } = useApp()
  const [scope, setScope] = React.useState<Scope>("near")
  const [older, setOlder] = React.useState(false)
  const a = area!
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/projekte?${areaQuery(a, { scope })}`)
  const join = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`)

  const cutoff = addDaysIso(todayIso(), -365)
  const recent = (i: ListItem) => older || i.ongoing || !i.date || i.date >= cutoff
  const items = data?.items ?? []
  const planned = items.filter((i) => i.stage === "planned")
  const works = items.filter((i) => i.stage === "underway")
  const done = items.filter((i) => i.stage === "done").filter(recent)
  const papers = (data?.papers ?? []).filter(recent)
  const hiddenOld = (data?.items.filter((i) => i.stage === "done").length ?? 0) - done.length + (data?.papers.length ?? 0) - papers.length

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

          <AreaMap items={[...planned, ...works, ...done]} home={{ lat: a.lat, lon: a.lon }} zoom={scope === "near" ? 13.4 : scope === "bezirk" ? 12 : 10.5} />

          {planned.length + works.length + done.length + papers.length === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyDescription>{m.empty}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : null}

          {planned.length ? (
            <Section title={m.planned} hint={m.plannedHint}>
              <ListRows items={planned} />
            </Section>
          ) : null}
          {works.length ? (
            <Section title={m.works} hint={m.worksHint}>
              <ListRows items={works} />
            </Section>
          ) : null}
          {done.length ? (
            <Section title={m.done} hint={m.doneHint}>
              <ListRows items={done} />
            </Section>
          ) : null}
          {papers.length ? (
            <Section title={m.papersTitle} hint={m.papersHint}>
              <ListRows items={papers} />
            </Section>
          ) : null}

          {hiddenOld > 0 || older ? (
            <Button variant="ghost" className="min-h-11 self-start" onClick={() => setOlder((o) => !o)}>
              {older ? m.showLess : m.showOlder}
            </Button>
          ) : null}

          <Stand iso={data.stand} />
        </>
      ) : null}
    </div>
  )
}
