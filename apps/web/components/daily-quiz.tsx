"use client"

import * as React from "react"
import { ExternalLink } from "lucide-react"
import { todayIso } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useApp } from "@/components/providers"
import { questionsFor } from "@/lib/quiz"

type Progress = { at: number; picks: Record<string, number> }

const keyOf = (day: string) => `bk.quiz.${day}`

function load(day: string): Progress {
  try {
    const raw = window.localStorage.getItem(keyOf(day))
    return raw ? (JSON.parse(raw) as Progress) : { at: 0, picks: {} }
  } catch {
    return { at: 0, picks: {} }
  }
}

/**
 * Tagesquiz: five questions a day, an explanation and a source after each answer.
 * No points, no ranking (decision 17.12.2026); progress is kept on this device only.
 */
export function DailyQuiz() {
  const { m, lang } = useApp()
  const day = todayIso()
  const questions = React.useMemo(() => questionsFor(day), [day])
  const [p, setP] = React.useState<Progress>({ at: 0, picks: {} })

  React.useEffect(() => setP(load(day)), [day])

  const save = (next: Progress) => {
    setP(next)
    try {
      window.localStorage.setItem(keyOf(day), JSON.stringify(next))
    } catch {
      // Storage blocked: the quiz still works for this visit.
    }
  }

  if (lang !== "de" || !questions.length) return null
  const done = p.at >= questions.length
  const q = questions[Math.min(p.at, questions.length - 1)]!
  const picked = p.picks[q.id]
  const answered = picked !== undefined
  const right = questions.filter((x) => p.picks[x.id] === x.correct).length

  return (
    <section aria-labelledby="quiz-title" className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold tracking-wider text-primary uppercase">
          {done ? m.quizTitle : m.quizProgress(p.at + 1, questions.length)}
        </span>
        <span aria-hidden className="flex gap-1">
          {questions.map((x, i) => (
            <span key={x.id} className={cn("size-2 rounded-full", i < p.at || (i === p.at && answered) ? "bg-foreground" : "bg-border")} />
          ))}
        </span>
      </div>

      {done ? (
        <>
          <h2 id="quiz-title" className="text-xl leading-snug">
            {m.quizDone(right, questions.length)}
          </h2>
          <p className="text-sm text-muted-foreground">{m.quizTomorrow}</p>
        </>
      ) : (
        <>
          <h2 id="quiz-title" className="text-xl leading-snug">
            {q.q}
          </h2>
          <div className="flex flex-col gap-2">
            {q.options.map((o, i) => {
              const isRight = i === q.correct
              const isPicked = i === picked
              return (
                <button
                  key={o}
                  type="button"
                  disabled={answered}
                  aria-pressed={isPicked}
                  onClick={() => save({ ...p, picks: { ...p.picks, [q.id]: i } })}
                  className={cn(
                    "min-h-12 rounded-xl border px-3.5 py-2.5 text-left text-[15px] transition-colors disabled:cursor-default",
                    !answered && "hover:bg-secondary",
                    answered && isRight && "border-foreground bg-foreground font-semibold text-background",
                    answered && isPicked && !isRight && "border-primary text-primary line-through"
                  )}
                >
                  {o}
                </button>
              )
            })}
          </div>

          {answered ? (
            <div aria-live="polite" className="flex flex-col gap-2">
              <p className="text-sm leading-relaxed">
                <strong>{picked === q.correct ? m.quizRight : m.quizWrong}</strong> {q.explain}
              </p>
              <div className="flex items-center justify-between gap-3">
                <a href={q.source.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-1 text-sm text-muted-foreground underline">
                  {m.quizMore(q.source.label)}
                  <ExternalLink aria-hidden className="size-3.5" />
                </a>
                <Button className="min-h-11 rounded-full" onClick={() => save({ ...p, at: p.at + 1 })}>
                  {p.at + 1 < questions.length ? m.quizNext : m.quizFinish}
                </Button>
              </div>
            </div>
          ) : null}
          {!q.reviewed ? <p className="text-xs text-muted-foreground">{m.quizUnreviewed}</p> : null}
        </>
      )}
    </section>
  )
}
