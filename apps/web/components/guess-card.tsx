"use client"

import * as React from "react"
import { Check, ChevronRight, CircleHelp, X } from "lucide-react"
import type { ListItem } from "@workspace/shared-kernel"
import { estimate, parseSalary } from "@workspace/budget"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { useApp } from "@/components/providers"
import { readJson } from "@/lib/use-since"

export type Guess = { week: string; item: ListItem; amount: number; year: number | null; options: number[]; answer: number }

const GUESS_KEY = "bk.guess"
const SALARY_KEY = "bk.salary"

/** One real grant, three rounded sums. Answer once per week, kept on the phone; no score anywhere. */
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
