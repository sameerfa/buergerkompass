"use client"

import * as React from "react"
import Link from "next/link"
import { Check, ChevronRight, X } from "lucide-react"
import { viewOf, TOPIC_LABEL } from "@workspace/shared-kernel"
import { estimate, parseSalary } from "@workspace/budget"

import { Button } from "@workspace/ui/components/button"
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
    <section aria-labelledby="guess-title" className="-mx-5 flex flex-col gap-4 border-b bg-card px-5 py-6">
      <div className="flex flex-col gap-3">
        <p className="font-heading text-[17px] font-medium text-muted-foreground">
          {m.guessTitle} · {m.guessWeek(String(Number(weekNo)))}
        </p>
        <h2 id="guess-title" className="text-[1.8rem] text-balance hyphens-auto">{grant ? m.guessQ(guess.year) : m.guessMotionsQ(topic)}</h2>
      </div>
      <div className="flex flex-col gap-4">
        {/* Only what it's about before the guess: the list row and the sheet show the sum. */}
        <p className="text-[17px] font-medium">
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
                className="min-h-12 justify-between text-[17px]"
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
          <div className="flex flex-col gap-2" aria-live="polite">
            <p>
              <span className="font-semibold">{right ? m.guessRight : m.guessWrong}</span> {m.guessReal(fmt(guess.amount))}
            </p>
            {people ? <p className="text-muted-foreground">{m.guessCompare(people.toLocaleString(locale), fmt(salary))}</p> : null}
            {guess.kind === "motions" ? <p className="text-muted-foreground">{m.guessMotionsNote}</p> : null}
            {guess.kind === "grant" ? (
              <Button variant="link" className="min-h-11 self-start px-0" onClick={() => openSheet(viewOf(guess.item))}>
                {m.guessDetails}
                <ChevronRight aria-hidden />
              </Button>
            ) : (
              <Button asChild variant="link" className="min-h-11 self-start px-0">
                <Link href={`/projekte?thema=${guess.topic}`}>
                  {m.guessMotionsOpen(topic)}
                  <ChevronRight aria-hidden />
                </Link>
              </Button>
            )}
            <p className="text-sm text-muted-foreground">{m.guessNext}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">{grant ? m.guessAbout : m.guessMotionsAbout}</p>
        )}
      </div>
    </section>
  )
}
