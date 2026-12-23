"use client"

import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Clock, X } from "lucide-react"
import { addDaysIso, formatDate, isDistrictOnly, todayIso, TOPIC_LABEL, TOPICS, viewOf, type ListItem, type NextUp, type Scope, type Step, type TopicKey } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { CHIP, CHIP_ROW, TEXT_LINK } from "@/components/chip"
import { Compass } from "@/components/compass"
import { DaysLeft } from "@/components/days-left"
import { FeedbackCard } from "@/components/feedback"
import { TOPIC_ICON } from "@/components/item-icon"
import { InfiniteRows, ListRow, ListRows, MoreRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { soonestFirst } from "@/lib/days-left"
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
  // Set from the home: "Wird gerade beraten → Alle".
  const [kind, setKind] = React.useState<"all" | "politik" | "bau">("all")
  const [picked, setPicked] = React.useState<string | null>(null)
  // Overview first; the full list with filters is one tap away.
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
  // Filtered by a topic, every row shows that topic first, also when it has several.
  const visible = ofStep(ofTopic(topic), step).map((i) => (topic === "all" ? i : { ...i, topics: [topic, ...(i.topics ?? []).filter((k) => k !== topic)] }))
  const total = visible.length
  const inBucket = (b: Bucket) => visible.filter((i) => bucketOf(i) === b)
  const topics = TOPICS.filter((k) => k === topic || topicCount(k) > 0)
  const ladder = LADDER.filter((b) => b === step || stepCount(b) > 0)

  const o = ov.data
  const join = joinData.data
  const open = (it: ListItem) => openSheet(viewOf(it))

  const live = soonestFirst(join?.live ?? [], todayIso())
  // An answer saved on the phone by an older version has no `nearest` yet: still loading, not "nothing there".
  const nearKnown = Boolean(o?.nearest)
  const nearest = o?.nearest ?? []
  const located = !isDistrictOnly(a)
  // The dark field belongs to the compass: without one it would only be a black bar.
  const compass = !showAll && located && !(nearKnown && !nearest.length)
  const home = React.useMemo(() => ({ lat: a.lat, lon: a.lon }), [a.lat, a.lon])
  // The picked topic chip can sit outside the scrolling row; bring it into view once the chips are there.
  const chips = React.useRef<HTMLDivElement>(null)
  const chipsReady = Boolean(data)
  React.useEffect(() => {
    const row = chips.current
    const chip = row?.querySelector<HTMLElement>("[data-state=on]")
    if (row && chip) row.scrollLeft = chip.offsetLeft - row.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2
  }, [topic, showAll, chipsReady])
  // To the middle of the screen: at the edge, the tab bar or the install bar would cover the row.
  const pick = (id: string) => {
    setPicked(id)
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    document.getElementById(`near-${id}`)?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" })
  }

  const scopes = (
    <ToggleGroup type="single" value={scope} aria-label={m.scopeAria} onValueChange={(v) => v && setScope(v as Scope)} spacing={2}>
      {SCOPES.map((s) => (
        <ToggleGroupItem key={s} value={s} className={CHIP}>
          {s === "bezirk" ? a.bezirk : m.scope.city}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )

  return (
    <div className="flex flex-col gap-9">
      <div className="flex flex-col">
        <ScreenHeader title={a.label} field={compass ? "asphalt" : undefined}>
          {compass ? <Compass items={nearest} home={home} picked={picked} onPick={pick} /> : <div className="h-4" />}
        </ScreenHeader>
        {stale ? <StaleNote /> : null}
        {error ? <ScreenError onRetry={reload} /> : null}
        {loading && (!cur.data || (!showAll && located && !nearKnown)) ? <ScreenSkeleton /> : null}
        {nearKnown && !showAll && located ? (
          <>
            {nearest.length ? (
              <ul className="-mx-5">
                {nearest.map((it, i) => (
                  <ListRow key={it.id} id={`near-${it.id}`} item={it} active={picked ? picked === it.id : i === 0} />
                ))}
              </ul>
            ) : null}
            <p className="pt-3 text-sm text-muted-foreground">{nearest.length ? m.nearNote : m.nearNone}</p>
          </>
        ) : null}
        {o && !showAll && o.bauCount ? (
          <Link href="/baustellen" className={TEXT_LINK}>
            {m.nearMap(o.bauCount)}
          </Link>
        ) : null}
      </div>

      {o && !showAll ? (
        <>
          {live[0] ? (
            <section className="-mx-5 bg-primary px-5 py-5 text-primary-foreground">
              <h2 className="mb-4 text-[1.65rem]">{m.joinCta}</h2>
              <DaysLeft item={live[0]} />
              {live.length > 1 ? (
                <Link href="/mitreden" className={`${TEXT_LINK} mt-1`}>
                  {m.showAll(live.length)}
                </Link>
              ) : null}
            </section>
          ) : null}

          {/* Straight to one subject: opens the full list, already filtered. */}
          <section className="flex flex-col gap-3">
            <h2 className="text-[1.65rem]">{m.topicHome}</h2>
            <ul className="-mx-5 grid grid-cols-3 border-t border-l">
              {TOPICS.filter((k) => o.topicCounts[k]).map((k) => {
                const Icon = TOPIC_ICON[k]
                return (
                  <li key={k} className="min-w-0 border-r border-b">
                    <button
                      type="button"
                      onClick={() => { setTopic(k); setPeriod("all"); openAll("all"); window.scrollTo(0, 0) }}
                      className="flex h-full min-h-24 w-full flex-col items-start justify-between gap-2 p-3.5 text-left outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset"
                    >
                      <span className="flex w-full items-start justify-between gap-2">
                        <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.9} />
                        <span className="font-heading text-xl leading-none font-medium text-muted-foreground tabular-nums">{o.topicCounts[k]}</span>
                      </span>
                      <span className="max-w-full text-base leading-tight font-semibold wrap-anywhere hyphens-auto">{t(TOPIC_LABEL[k].short)}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>

          <section className="flex flex-col gap-3">
            {o.fresh.length || o.orders.length ? (
              <>
                <h2 className="text-[1.65rem]">
                  {lastVisit ? m.newSinceDay(t(formatDate(lastVisit, "dayShort"))) : m.newRecent}
                  <span className="pl-2 text-xl font-medium text-muted-foreground tabular-nums">{o.freshCount}</span>
                </h2>
                {scopes}
                {o.fresh.length ? <MoreRows key={scope} items={o.fresh} by="date" /> : null}
                {o.orders.length ? (
                  <details className="group border-b">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">
                      {m.ordersTitle(o.ordersCount)}
                      <span aria-hidden className="font-heading text-2xl leading-none group-open:rotate-45">
                        +
                      </span>
                    </summary>
                    <p className="pb-2 text-[15px] text-muted-foreground">{m.ordersKind}</p>
                    <ListRows items={o.orders} by="date" />
                  </details>
                ) : null}
              </>
            ) : (
              <>
                <h2 className="text-[1.65rem]">{m.recentTitle}</h2>
                {lastVisit ? <p className="-mt-1 text-muted-foreground">{m.nothingNew}</p> : null}
                {scopes}
                {o.recent?.length ? <MoreRows key={scope} items={o.recent} by="date" /> : null}
              </>
            )}
          </section>

          <FeedbackCard visit={visitCount} />

          <section className="flex flex-col gap-3">
            <h2 className="text-[1.65rem]">
              {m.beratenTitle}
              <span className="pl-2 text-xl font-medium text-muted-foreground tabular-nums">{o.beratenCount}</span>
            </h2>
            {o.beraten.length ? <ListRows items={o.beraten} by="date" /> : <p className="text-muted-foreground">{m.empty}</p>}
            <div className="flex flex-col">
              {o.beratenCount > o.beraten.length ? (
                <button type="button" onClick={() => openAll("politik")} className={TEXT_LINK}>
                  {m.showAll(o.beratenCount)}
                </button>
              ) : null}
              <button type="button" onClick={() => openAll("all")} className={TEXT_LINK}>
                {m.allItems(o.allCount)}
              </button>
            </div>
          </section>

          {o.nextUp.length ? (
            <Section title={m.nextTitle}>
              <ul className="border-t">
                {o.nextUp.map((n) => {
                  const it = o.nextUpItems.find((i) => i.id === n.ref)
                  return (
                    <li key={n.ref + n.date} className="border-b">
                      <button type="button" className="min-h-12 w-full py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring" onClick={() => it && open(it)}>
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
        <div className="-mt-5 flex flex-col gap-6">
          <button type="button" className={TEXT_LINK} onClick={() => { setShowAll(false); setKind("all"); window.scrollTo(0, 0) }}>
            <ArrowLeft aria-hidden className="size-4" />
            {m.backOverview}
          </button>
          {scopes}
          {data ? (
            <>
          {kind !== "all" ? (
            <Button variant="secondary" className="min-h-11 self-start" onClick={() => setKind("all")} aria-label={m.kindClear}>
              {kind === "bau" ? m.kindBau : m.kindPolitik}
              <X aria-hidden />
            </Button>
          ) : null}
          {/* Two filters, both visible: what it's about, then where it stands. */}
          <div className="flex flex-col gap-1.5">
            <p className="font-semibold">{m.topicTitle}</p>
            <div ref={chips} className={CHIP_ROW}>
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
                      <Icon aria-hidden className="size-[18px]" />
                      {t(TOPIC_LABEL[k].short)}
                      <span className="tabular-nums opacity-70">{topicCount(k)}</span>
                    </ToggleGroupItem>
                  )
                })}
              </ToggleGroup>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="font-semibold">{m.stepTitle}</p>
            <div className={`flex items-center gap-2 ${CHIP_ROW}`}>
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
                  <Button variant="outline" size="icon" className="size-11 shrink-0" aria-label={`${m.timeAria}: ${m.time[period]}`}>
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
            <p className="text-muted-foreground">{m.empty}</p>
          ) : null}

          {step === "all"
            ? SECTIONS.map((b) => {
                const list = inBucket(b)
                return list.length ? (
                  <Section key={b} title={m.step[b]} hint={m.stepHint[b]} count={list.length}>
                    <ListRows items={list.slice(0, PREVIEW)} />
                    {list.length > PREVIEW ? (
                      <button type="button" className={TEXT_LINK} onClick={() => setStep(b)}>
                        {m.showAll(list.length)}
                      </button>
                    ) : null}
                  </Section>
                ) : null
              })
            : (
              <Section title={m.step[step]} hint={m.stepHint[step]} count={visible.length}>
                {visible.length ? (
                  <InfiniteRows items={visible} />
                ) : (
                  <p className="text-muted-foreground">{m.empty}</p>
                )}
              </Section>
            )}

          <Stand iso={data.stand} />
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
