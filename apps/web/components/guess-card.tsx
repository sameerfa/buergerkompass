"use client"

import * as React from "react"
import Link from "next/link"
import { Check, ChevronRight, CircleHelp, X } from "lucide-react"
import { TOPIC_LABEL } from "@workspace/shared-kernel"
import { estimate, parseSalary } from "@workspace/budget"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { useApp } from "@/components/providers"
import type { Guess } from "@/lib/guess"
import { readJson } from "@/lib/use-since"

const GUESS_KEY = "bk.guess"
const SALARY_KEY = "bk.salary"

/**
 * "Schätz mal": one real number a week, three rounded answers. Answer once, kept on the phone; no score anywhere.
 * Odd weeks a grant of the Bezirksamt, even weeks the motions on one topic in the Bezirksversammlung.
 */
export function GuessCard({ guess }: { guess: Guess }) {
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
  const grant = guess.kind === "grant"
  const fmt = (n: number) =>
    grant ? new Intl.NumberFormat(locale, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n) : n.toLocaleString(locale)
  const pick = (i: number) => {
    setPicked(i)
    try {
      localStorage.setItem(key, String(i))
    } catch {
      // ignore
    }
  }
  // Grants: tie the sum to the tax screen, how many people's Hamburg share of income tax that is.
  const perPerson = estimate(salary).hamburg
  const people = grant && perPerson > 0 ? Math.max(1, Math.round(guess.amount / perPerson)) : null
  const weekNo = guess.week.split("-W")[1] ?? guess.week
  const right = picked === guess.answer
  const topic = guess.kind === "motions" ? t(TOPIC_LABEL[guess.topic].short) : ""

  return (
    <Card className="gap-3 py-4">
      <CardHeader className="px-4">
        <CardDescription className="flex items-center gap-1.5">
          <CircleHelp aria-hidden className="size-4" />
          {m.guessTitle} · {m.guessWeek(String(Number(weekNo)))}
        </CardDescription>
        <CardTitle className="leading-snug">{grant ? m.guessQ(guess.year) : m.guessMotionsQ(topic)}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 px-4">
        {/* Only what it's about before the guess: the list row and the sheet show the sum. */}
        <p className="rounded-lg bg-muted px-3 py-2 text-sm">
          {guess.kind === "grant" ? t(guess.item.short) || guess.item.view.title : m.guessMotionsWhere(guess.bezirk)}
        </p>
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
                {m.guessOption(fmt(v))}
                {isAnswer ? <Check aria-hidden /> : isWrongPick ? <X aria-hidden /> : null}
              </Button>
            )
          })}
        </div>
        {picked !== null ? (
          <div className="flex flex-col gap-2 text-sm" aria-live="polite">
            <p>
              <span className="font-semibold">{right ? m.guessRight : m.guessWrong}</span> {m.guessReal(fmt(guess.amount))}
            </p>
            {people ? <p className="text-muted-foreground">{m.guessCompare(people.toLocaleString(locale), fmt(salary))}</p> : null}
            {guess.kind === "motions" ? <p className="text-muted-foreground">{m.guessMotionsNote}</p> : null}
            {guess.kind === "grant" ? (
              <Button variant="ghost" className="min-h-11 self-start px-2" onClick={() => openSheet(guess.item.view)}>
                {m.guessDetails}
                <ChevronRight aria-hidden />
              </Button>
            ) : (
              <Button asChild variant="ghost" className="min-h-11 self-start px-2">
                <Link href={`/projekte?thema=${guess.topic}`}>
                  {m.guessMotionsOpen(topic)}
                  <ChevronRight aria-hidden />
                </Link>
              </Button>
            )}
            <p className="text-xs text-muted-foreground">{m.guessNext}</p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{grant ? m.guessAbout : m.guessMotionsAbout}</p>
        )}
      </CardContent>
    </Card>
  )
}
