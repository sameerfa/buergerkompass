"use client"

import * as React from "react"
import Link from "next/link"
import { Check, ChevronRight, CircleHelp, MapPin, MessageCircle, X } from "lucide-react"
import { addDaysIso, formatDate, todayIso, type ListItem } from "@workspace/shared-kernel"
import { estimate, parseSalary } from "@workspace/budget"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type ProjData = { items: ListItem[]; papers: ListItem[]; stand: string | null }
type JoinData = { live: ListItem[]; plans: ListItem[] }
type Guess = { week: string; item: ListItem; amount: number; year: number | null; options: number[]; answer: number }
type TaxData = { guess: Guess | null }

const VISIT_KEY = "bk.visit"
const GUESS_KEY = "bk.guess"
const SALARY_KEY = "bk.salary"
/** First visit: show what's new in the last two weeks. */
const FIRST_DAYS = 14
const NEW_MAX = 5
const DONE_DAYS = 180
const DONE_MAX = 2

/** Reads localStorage; screens only mount on the client (behind AreaGate), so this is safe in render. */
function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T | null
  } catch {
    return null
  }
}

/**
 * "Since your last visit" stays stable for the whole day: the stored `since` only moves on
 * when you come back on a later day. Kept on the phone only.
 */
function useSince(): { since: string; first: boolean } {
  const [v] = React.useState(() => {
    const today = todayIso()
    const stored = readJson<{ seen: string; since: string }>(VISIT_KEY)
    const since = !stored ? addDaysIso(today, -FIRST_DAYS) : stored.seen === today ? stored.since : stored.seen
    return { since, first: !stored, today }
  })
  React.useEffect(() => {
    try {
      localStorage.setItem(VISIT_KEY, JSON.stringify({ seen: v.today, since: v.since }))
    } catch {
      // private mode: works for this visit only
    }
  }, [v])
  return v
}

export function HeuteScreen() {
  const { area, m, t } = useApp()
  const a = area!
  const since = useSince()
  const { data, error, loading, stale, reload } = useScreen<ProjData>(`/api/screens/projekte?${areaQuery(a, { scope: "near" })}`)
  const join = useScreen<JoinData>(`/api/screens/mitreden?${areaQuery(a)}`).data
  const tax = useScreen<TaxData>(`/api/screens/steuergeld?${areaQuery(a)}`).data

  const today = todayIso()
  const all = [...(data?.items ?? []), ...(data?.papers ?? [])]
  const byDateDesc = (x: ListItem, y: ListItem) => (y.date ?? "").localeCompare(x.date ?? "")
  const fresh = all.filter((i) => i.date && i.date > since.since && i.date <= today).sort(byDateDesc)
  const doneCutoff = addDaysIso(today, -DONE_DAYS)
  const done = all.filter((i) => i.step === "fertig" && i.date && i.date >= doneCutoff && i.date <= today).sort(byDateDesc).slice(0, DONE_MAX)
  const joinTotal = join ? join.live.length + join.plans.length : 0

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">{m.todayTitle}</h1>
        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{a.street}</span>
        </p>
      </div>

      {stale ? <StaleNote /> : null}

      {/* Same neutral banner as on Projekte: only counts, no project singled out. */}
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

      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <Section
          title={since.first ? m.newFirst : m.newSince(t(formatDate(since.since, "dayShort")))}
          hint={m.newHint}
          count={fresh.length || undefined}
        >
          {fresh.length ? (
            <ListRows items={fresh.slice(0, NEW_MAX)} />
          ) : (
            <Empty className="border">
              <EmptyHeader>
                <EmptyDescription>{m.newNone}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          <Button asChild variant="ghost" className="min-h-11 self-start px-2">
            <Link href="/projekte">
              {fresh.length > NEW_MAX ? m.showAll(fresh.length) : m.allInProjects}
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </Section>
      ) : null}

      {tax?.guess ? <GuessCard key={tax.guess.week} guess={tax.guess} /> : null}

      {done.length ? (
        <Section title={m.doneTitle} hint={m.doneHint}>
          <ListRows items={done} />
        </Section>
      ) : null}

      {data ? <Stand iso={data.stand} /> : null}
    </div>
  )
}

/** One real grant, three rounded sums. Answer once per week, kept on the phone; no score anywhere. */
function GuessCard({ guess }: { guess: Guess }) {
  const { m, t, lang, openSheet } = useApp()
  const key = `${GUESS_KEY}:${guess.week}`
  const [picked, setPicked] = React.useState<number | null>(() => {
    const saved = readJson<number>(key)
    return typeof saved === "number" ? saved : null
  })
  const [salary] = React.useState(() => {
    let s = 0
    try {
      s = parseSalary(localStorage.getItem(SALARY_KEY) ?? "")
    } catch {
      // ignore
    }
    return s > 0 ? s : 45000
  })

  const locale = lang === "de" ? "de-DE" : "en-GB"
  const eur = (n: number) => new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)
  const pick = (i: number) => {
    setPicked(i)
    try {
      localStorage.setItem(key, String(i))
    } catch {
      // ignore
    }
  }
  // Tie the sum to the tax screen: how many people's Hamburg share of income tax that is.
  const perPerson = estimate(salary).hamburg
  const people = perPerson > 0 ? Math.max(1, Math.round(guess.amount / perPerson)) : null
  const weekNo = guess.week.split("-W")[1] ?? guess.week
  const right = picked === guess.answer

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardDescription className="flex items-center gap-1.5">
          <CircleHelp aria-hidden className="size-4" />
          {m.guessTitle} · {m.guessWeek(String(Number(weekNo)))}
        </CardDescription>
        <CardTitle className="leading-snug">{m.guessQ(guess.year)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
        {/* Only the purpose before the guess: the list row and the sheet show the sum. */}
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">{t(guess.item.short) || guess.item.view.title}</p>
        <div className="flex flex-col gap-2" role="group" aria-label={m.guessTitle}>
          {guess.options.map((v, i) => {
            const isAnswer = picked !== null && i === guess.answer
            const isWrongPick = picked === i && !right
            return (
              <Button
                key={i}
                variant={isAnswer ? "default" : "outline"}
                className="min-h-11 justify-between"
                aria-pressed={picked === i}
                disabled={picked !== null && !isAnswer && !isWrongPick}
                onClick={() => picked === null && pick(i)}
              >
                {m.guessOption(eur(v))}
                {isAnswer ? <Check aria-hidden /> : isWrongPick ? <X aria-hidden /> : null}
              </Button>
            )
          })}
        </div>
        {picked !== null ? (
          <div className="flex flex-col gap-2 text-sm" aria-live="polite">
            <p>
              <span className="font-semibold">{right ? m.guessRight : m.guessWrong}</span> {m.guessReal(eur(guess.amount))}
            </p>
            {people ? <p className="text-muted-foreground">{m.guessCompare(people.toLocaleString(locale), eur(salary))}</p> : null}
            <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => openSheet(guess.item.view)}>
              {m.guessDetails}
              <ChevronRight aria-hidden />
            </Button>
            <p className="text-xs text-muted-foreground">{m.guessNext}</p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{m.guessAbout}</p>
        )}
      </CardContent>
    </Card>
  )
}
