"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, CalendarClock, ChevronRight, Clock, HardHat, X } from "lucide-react"
import { addDaysIso, formatDate, isDistrictOnly, todayIso, TOPIC_LABEL, TOPICS, type ListItem, type NextUp, type Scope, type Step, type TopicKey } from "@workspace/shared-kernel"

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
import { JoinCard, NewsCard, OrdersCard, Shelf } from "@/components/home-cards"
import { FeedbackCard } from "@/components/feedback"
import { HomeMap } from "@/components/home-map"
import { TOPIC_ICON } from "@/components/item-icon"
import { InfiniteRows, ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { isBau, isBeraten, type Overview } from "@/lib/overview"
import { useVisit } from "@/lib/use-since"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { items: ListItem[]; nextUp: NextUp[]; papers: ListItem[]; stand: string | null }
type JoinData = { live: ListItem[]; plans: ListItem[] }

/** "Mein Bezirk" already contains everything near you (marked in the list), so there is no separate "Nähe". */
const SCOPES: Scope[] = ["bezirk", "city"]
/**
 * Filter buckets: the steps of a decision, plus "anfragen" for everything that is no step towards one:
 * questions to the office, its answers and its updates to the council. Chip and section use the same word.
 */
type Bucket = Exclude<Step, "fragen"> | "anfragen"
/** Filter chips in the order of the process; questions and updates last. */
const LADDER: Bucket[] = ["gefordert", "beratung", "entschieden", "umsetzung", "fertig", "anfragen"]
/** Order of the sections in the "Alles" view: what affects you now first. */
const SECTIONS: Bucket[] = ["umsetzung", "beratung", "gefordert", "entschieden", "fertig", "anfragen"]
type Period = "30" | "180" | "365" | "all"
const PERIODS: Period[] = ["30", "180", "365", "all"]
/** In the "Alles" view each section shows this many, with a link to see the whole bucket. */
const PREVIEW = 5
/** "Neu seit deinem letzten Besuch" shows this many before "Alle anzeigen". */
/** Cards in a swipeable row before "Alle anzeigen". */
const SHELF_MAX = 10

const CHIP =
  "h-10 min-h-11 flex-none gap-1.5 rounded-full border bg-card px-3.5 text-sm data-[state=on]:border-foreground data-[state=on]:bg-foreground data-[state=on]:text-background"

const bucketOf = (i: ListItem): Bucket => (!i.step || i.step === "fragen" ? "anfragen" : i.step)

export function ProjekteScreen() {
  const { area, m, t, openSheet } = useApp()
  const [scope, setScope] = React.useState<Scope>("bezirk")
  // Deep link from Parteien ("6 Vorgänge zu Wohnen in deiner Nähe"): /projekte?thema=wohnen.
  // The screen only mounts on the client (behind AreaGate), so reading the URL here is safe.
  const [topic, setTopic] = React.useState<TopicKey | "all">(() => {
    const q = typeof window === "undefined" ? null : new URLSearchParams(window.location.search).get("thema")
    return q && (TOPICS as readonly string[]).includes(q) ? (q as TopicKey) : "all"
  })
  const [step, setStep] = React.useState<Bucket | "all">("all")
  const [period, setPeriod] = React.useState<Period>("365")
  // Set from the home: "Wird gerade beraten → Alle" or the Baustellen line.
  const [kind, setKind] = React.useState<"all" | "politik" | "bau">("all")
  const [ordersOpen, setOrdersOpen] = React.useState(false)
  // Overview first (design E); the full list with filters is one tap away.
  const [showAll, setShowAll] = React.useState(() => typeof window !== "undefined" && new URLSearchParams(window.location.search).has("thema"))
  const { since: lastVisit, count: visitCount } = useVisit()
  const a = area!
  // Home: a slim overview (a few dozen items). The full list loads only when "Alle" is opened.
  const ov = useScreen<Overview>(`/api/screens/projekte/overview?${areaQuery(a, { scope, ...(lastVisit ? { since: lastVisit } : {}) })}`)
  const full = useScreen<Data>(showAll ? `/api/screens/projekte?${areaQuery(a, { scope })}` : null)
  const cur = showAll ? full : ov
  const { error, loading, stale, reload } = cur
  const data = full.data
  const joinData = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`)

  // Running projects and plans in progress always show; the period filters papers and finished work.
  const cutoff = period === "all" ? "" : addDaysIso(todayIso(), -Number(period))
  const inPeriod = (i: ListItem) => !cutoff || i.ongoing || !i.date || i.date >= cutoff
  const items = data?.items ?? []
  const ofKind = (i: ListItem) => (kind === "all" ? true : kind === "bau" ? isBau(i) : isBeraten(i))
  const all = [...items, ...(data?.papers ?? [])].filter((i) => inPeriod(i) && ofKind(i))
  const openAll = (k: "all" | "politik" | "bau") => {
    setKind(k)
    setShowAll(true)
  }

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

  const o = ov.data
  const join = joinData.data
  const open = (it: ListItem) => openSheet({ ...it.view, stage: it.view.stage ?? it.stage, topics: it.view.topics ?? it.topics, step: it.view.step ?? it.step })

  const live = join?.live ?? []

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <h1 className="pr-14 text-[2rem] leading-tight">{m.tabs.projekte}</h1>
        <div role="group" aria-label={m.scopeAria} className="flex gap-2">
          {SCOPES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={scope === s}
              onClick={() => setScope(s)}
              className={
                scope === s
                  ? "h-10 rounded-full bg-foreground px-4 text-sm font-semibold text-background"
                  : "h-10 rounded-full border px-4 text-sm"
              }
            >
              {s === "bezirk" ? a.bezirk : m.scope.city}
            </button>
          ))}
        </div>
      </div>

      {stale ? <StaleNote /> : null}
      {loading && !cur.data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {o && !showAll ? (
        <>
          {o.fresh.length || o.orders.length ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <h2 className="text-xl">{lastVisit ? m.newSinceDay(t(formatDate(lastVisit, "dayShort"))) : m.newRecent}</h2>
                <span className="flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-primary px-1.5 text-[13px] font-semibold text-primary-foreground tabular-nums">
                  {o.freshCount}
                </span>
              </div>
              <Shelf label={m.newSince}>
                {o.fresh.slice(0, 1).map((it) => (
                  <NewsCard key={it.id} item={it} />
                ))}
                {o.orders.length ? (
                  ordersOpen ? (
                    o.orders.map((it) => <NewsCard key={it.id} item={it} />)
                  ) : (
                    <OrdersCard items={o.orders} count={o.ordersCount} onOpen={() => setOrdersOpen(true)} />
                  )
                ) : null}
                {o.fresh.slice(1, SHELF_MAX).map((it) => (
                  <NewsCard key={it.id} item={it} />
                ))}
              </Shelf>
            </section>
          ) : o.recent?.length ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex flex-col gap-0.5">
                <h2 className="text-xl">{m.recentTitle}</h2>
                {lastVisit ? <p className="text-sm text-muted-foreground">{m.nothingNew}</p> : null}
              </div>
              <Shelf label={m.recentTitle}>
                {o.recent.slice(0, SHELF_MAX).map((it) => (
                  <NewsCard key={it.id} item={it} seen />
                ))}
              </Shelf>
            </section>
          ) : null}

          {live.length ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-xl">{m.joinCta}</h2>
                <Link href="/mitreden" className="min-h-11 content-center text-sm text-muted-foreground">
                  {m.showAll(live.length)}
                </Link>
              </div>
              <Shelf label={m.joinCta}>
                {live.slice(0, SHELF_MAX).map((it) => (
                  <JoinCard key={it.id} item={it} />
                ))}
              </Shelf>
            </section>
          ) : null}

          <FeedbackCard visit={visitCount} />

          <section className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-xl">{m.beratenTitle}</h2>
              {o.beratenCount > o.beraten.length ? (
                <button type="button" onClick={() => openAll("politik")} className="min-h-11 shrink-0 text-sm text-muted-foreground underline-offset-4 hover:underline">
                  {m.showAll(o.beratenCount)}
                </button>
              ) : null}
            </div>
            {o.beraten.length ? <ListRows items={o.beraten} /> : <p className="text-sm text-muted-foreground">{m.empty}</p>}

            <button type="button" onClick={() => openAll("all")} className="min-h-11 self-start text-sm text-muted-foreground underline-offset-4 hover:underline">
              {m.allWithFilters(o.allCount)}
            </button>
          </section>

          {o.bauCount ? (
            <section className="flex flex-col gap-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="flex items-center gap-2 text-xl">
                  <HardHat aria-hidden className="size-5 shrink-0 text-muted-foreground" strokeWidth={1.75} />
                  {m.bauTitle}
                </h2>
                <Link href="/baustellen" className="flex min-h-11 shrink-0 items-center text-sm text-muted-foreground underline-offset-4 hover:underline">
                  {m.bauMap(o.bauCount)}
                </Link>
              </div>
              <HomeMap pins={o.bauPins} home={{ lat: a.lat, lon: a.lon }} label={m.bauMap(o.bauCount)} showHome={!isDistrictOnly(a)} zoom={isDistrictOnly(a) ? 11.5 : undefined} />
            </section>
          ) : null}

          {o.nextUp.length ? (
            <Section title={m.nextTitle}>
              <ul className="flex flex-col">
                {o.nextUp.map((n) => {
                  const it = o.nextUpItems.find((i) => i.id === n.ref)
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

          <Stand iso={o.stand} />
        </>
      ) : null}

      {showAll ? (
        <>
          <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => { setShowAll(false); setKind("all") }}>
            <ArrowLeft aria-hidden />
            {m.backOverview}
          </Button>
          {data ? (
            <>
          {kind !== "all" ? (
            <Button variant="secondary" className="min-h-11 self-start rounded-full" onClick={() => setKind("all")} aria-label={m.kindClear}>
              {kind === "bau" ? m.kindBau : m.kindPolitik}
              <X aria-hidden />
            </Button>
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
                {ladder.map((b) => (
                  <ToggleGroupItem key={b} value={b} className={CHIP}>
                    {m.step[b]}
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
                  <Section key={b} title={m.step[b]} hint={m.stepHint[b]} count={list.length}>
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
              <Section title={m.step[step]} hint={m.stepHint[step]} count={visible.length}>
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
        </>
      ) : null}
    </div>
  )
}
