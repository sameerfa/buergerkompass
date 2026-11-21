"use client"

import * as React from "react"
import Link from "next/link"
import { CalendarClock, ChevronRight, Clock, MapPin, MessageCircle } from "lucide-react"
import { addDaysIso, formatDate, todayIso, TOPIC_LABEL, TOPICS, type ListItem, type NextUp, type Scope, type Step, type TopicKey } from "@workspace/shared-kernel"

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
import { AreaMap } from "@/components/area-map"
import { TOPIC_ICON } from "@/components/item-icon"
import { InfiniteRows, ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { useLastVisit } from "@/lib/use-since"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }
type JoinData = { live: ListItem[]; plans: ListItem[] }

const SCOPES: Scope[] = ["near", "bezirk", "city"]
/** Filter buckets: the steps, plus "info" for updates from the office that are no step at all. */
type Bucket = Step | "info"
/** Questions are their own track, so they sit apart from the ladder in the filter. */
const LADDER: Bucket[] = ["gefordert", "beratung", "entschieden", "umsetzung", "fertig", "info"]
/** Order of the sections in the "Alles" view: what affects you now first. */
const SECTIONS: Bucket[] = ["umsetzung", "beratung", "gefordert", "entschieden", "fragen", "fertig", "info"]
type Period = "30" | "180" | "365" | "all"
const PERIODS: Period[] = ["30", "180", "365", "all"]
/** In the "Alles" view each section shows this many, with a link to see the whole bucket. */
const PREVIEW = 5
/** "Neu seit deinem letzten Besuch" shows this many before "Alle anzeigen". */
const NEW_PREVIEW = 3

const CHIP =
  "h-10 min-h-11 flex-none gap-1.5 rounded-full border bg-card px-3.5 text-sm data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"

const bucketOf = (i: ListItem): Bucket => i.step ?? "info"

export function ProjekteScreen() {
  const { area, m, t, openSheet } = useApp()
  const [scope, setScope] = React.useState<Scope>("near")
  // Deep link from Parteien ("6 Vorgänge zu Wohnen in deiner Nähe"): /projekte?thema=wohnen.
  // The screen only mounts on the client (behind AreaGate), so reading the URL here is safe.
  const [topic, setTopic] = React.useState<TopicKey | "all">(() => {
    const q = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("thema")
    return q && (TOPICS as readonly string[]).includes(q) ? (q as TopicKey) : "all"
  })
  const [step, setStep] = React.useState<Bucket | "all">("all")
  const [period, setPeriod] = React.useState<Period>("365")
  const [showAllNew, setShowAllNew] = React.useState(false)
  const lastVisit = useLastVisit()
  const a = area!
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/projekte?${areaQuery(a, { scope })}`)
  const joinData = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`)

  // Running projects and plans in progress always show; the period filters papers and finished work.
  const cutoff = period === "all" ? "" : addDaysIso(todayIso(), -Number(period))
  const inPeriod = (i: ListItem) => !cutoff || i.ongoing || !i.date || i.date >= cutoff
  const items = data?.items ?? []
  const all = [...items, ...(data?.papers ?? [])].filter(inPeriod)
  // Everything dated after your last visit (none on the very first visit), independent of the filters.
  const today = todayIso()
  const fresh = lastVisit
    ? [...items, ...(data?.papers ?? [])]
        .filter((i) => i.date && i.date > lastVisit && i.date <= today)
        .sort((x, y) => (y.date ?? "").localeCompare(x.date ?? ""))
    : []

  // Each filter's counts follow the other filter, so a chip never promises items that aren't there.
  const ofTopic = (k: TopicKey | "all") => (k === "all" ? all : all.filter((i) => i.topics?.includes(k)))
  const ofStep = (list: ListItem[], b: Bucket | "all") => (b === "all" ? list : list.filter((i) => bucketOf(i) === b))
  const topicCount = (k: TopicKey | "all") => ofStep(ofTopic(k), step).length
  const stepCount = (b: Bucket | "all") => ofStep(ofTopic(topic), b).length
  const visible = ofStep(ofTopic(topic), step)
  const total = visible.length
  const inBucket = (b: Bucket) => visible.filter((i) => bucketOf(i) === b)
  const topics = TOPICS.filter((k) => k === topic || topicCount(k) > 0)
  const ladder = LADDER.filter((b) => b === step || stepCount(b) > 0)
  const mapItems = visible.filter((i) => i.point && i.stage)

  const join = joinData.data
  const joinTotal = join ? join.live.length + join.plans.length : 0
  const open = (it: ListItem) => openSheet({ ...it.view, stage: it.view.stage ?? it.stage, topics: it.view.topics ?? it.topics })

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

          {/* Only when there is something new: no empty block for people who come back rarely. */}
          {lastVisit && fresh.length ? (
            <Section title={m.newSince} sub={m.newSinceSub(t(formatDate(lastVisit, "dayShort")))} hint={m.newHint} count={fresh.length}>
              <ListRows items={showAllNew ? fresh : fresh.slice(0, NEW_PREVIEW)} />
              {fresh.length > NEW_PREVIEW && !showAllNew ? (
                <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => setShowAllNew(true)}>
                  {m.showAll(fresh.length)}
                  <ChevronRight aria-hidden />
                </Button>
              ) : null}
            </Section>
          ) : null}

          {/* Two filters, both visible: what it's about, then where it stands. */}
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-muted-foreground">{m.topicTitle}</p>
            <div className="-mx-4 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <ToggleGroup
                type="single"
                value={topic}
                aria-label={m.topicAria}
                onValueChange={(v) => setTopic((v || "all") as TopicKey | "all")}
                spacing={2}
                className="flex-none"
              >
                <ToggleGroupItem value="all" className={CHIP}>
                  {m.topicAll}
                  <span className="tabular-nums opacity-70">{topicCount("all")}</span>
                </ToggleGroupItem>
                {topics.map((k) => {
                  const Icon = TOPIC_ICON[k]
                  return (
                    <ToggleGroupItem key={k} value={k} className={CHIP} aria-label={t(TOPIC_LABEL[k].long)}>
                      <Icon aria-hidden className="size-4" strokeWidth={1.75} />
                      {t(TOPIC_LABEL[k].short)}
                      <span className="tabular-nums opacity-70">{topicCount(k)}</span>
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-semibold text-muted-foreground">{m.stepTitle}</p>
            <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <ToggleGroup
                type="single"
                value={step}
                aria-label={m.stepAria}
                onValueChange={(v) => setStep((v || "all") as Bucket | "all")}
                spacing={2}
                className="flex-none"
              >
                <ToggleGroupItem value="all" className={CHIP}>
                  {m.stepAll}
                </ToggleGroupItem>
                {step === "fragen" || stepCount("fragen") > 0 ? (
                  <ToggleGroupItem value="fragen" className={`${CHIP} border-dashed`}>
                    {m.stepChip.fragen}
                    <span className="tabular-nums opacity-70">{stepCount("fragen")}</span>
                  </ToggleGroupItem>
                ) : null}
                {ladder.length ? <span aria-hidden className="mx-0.5 h-6 w-px shrink-0 bg-border" /> : null}
                {ladder.map((b) => (
                  <ToggleGroupItem key={b} value={b} className={CHIP}>
                    {m.stepChip[b]}
                    <span className="tabular-nums opacity-70">{stepCount(b)}</span>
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

          {step === "all"
            ? SECTIONS.map((b) => {
                const list = inBucket(b)
                return list.length ? (
                  <Section key={b} title={m.stepSection[b]} hint={m.stepHint[b]} count={list.length}>
                    <ListRows items={list.slice(0, PREVIEW)} />
                    {list.length > PREVIEW ? (
                      <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => setStep(b)}>
                        {m.showAll(list.length)}
                        <ChevronRight aria-hidden />
                      </Button>
                    ) : null}
                  </Section>
                ) : null
              })
            : (
              <Section title={m.stepSection[step]} hint={m.stepHint[step]} count={visible.length}>
                {visible.length ? (
                  <InfiniteRows items={visible} />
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
