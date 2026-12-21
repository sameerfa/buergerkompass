"use client"

import * as React from "react"
import { FileText } from "lucide-react"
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
  const { m, lang, openSource } = useApp()
  const day = todayIso()
  const questions = React.useMemo(() => questionsFor(day), [day])
  const [p, setP] = React.useState<Progress>({ at: 0, picks: {} })
  const [pct, setPct] = React.useState<Record<string, number | null>>({})

  React.useEffect(() => setP(load(day)), [day])

  // Shares for questions already answered today (after a reload).
  React.useEffect(() => {
    const ids = questions.map((x) => x.id).join(",")
    let live = true
    fetch(`/api/quiz?ids=${encodeURIComponent(ids)}`)
      .then((r) => (r.ok ? r.json() : { shares: [] }))
      .then((d: { shares: { question: string; pct: number | null }[] }) => live && setPct(Object.fromEntries(d.shares.map((x) => [x.question, x.pct]))))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [questions])

  const answer = (id: string, pick: number) => {
    save({ ...p, picks: { ...p.picks, [id]: pick } })
    // Counted once per question per day and device: the pick is stored before, the button is disabled after.
    fetch("/api/quiz", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question: id, pick }) })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { pct: number | null } | null) => d && setPct((cur) => ({ ...cur, [id]: d.pct })))
      .catch(() => {})
  }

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
    <section aria-labelledby="quiz-title" className="-mx-5 flex flex-col gap-4 bg-asphalt px-5 py-6 text-asphalt-foreground">
      <div className="flex items-center justify-between gap-3">
        <span className="font-heading text-[17px] font-medium text-asphalt-muted">
          {done ? m.quizTitle : m.quizProgress(p.at + 1, questions.length)}
        </span>
        <span aria-hidden className="flex gap-1">
          {questions.map((x, i) => (
            <span key={x.id} className={cn("h-1.5 w-5", i < p.at || (i === p.at && answered) ? "bg-primary" : "bg-asphalt-line")} />
          ))}
        </span>
      </div>

      {done ? (
        <>
          <h2 id="quiz-title" className="text-[1.8rem] text-balance hyphens-auto">
            {m.quizDone(right, questions.length)}
          </h2>
          <p className="text-asphalt-muted">{m.quizTomorrow}</p>
        </>
      ) : (
        <>
          <h2 id="quiz-title" className="text-[1.8rem] text-balance hyphens-auto">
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
                  onClick={() => answer(q.id, i)}
                  className={cn(
                    "min-h-12 border border-asphalt-line px-4 py-3 text-left text-[17px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-asphalt-foreground disabled:cursor-default",
                    !answered && "hover:border-asphalt-foreground",
                    answered && isRight && "border-asphalt-foreground bg-asphalt-foreground font-semibold text-asphalt",
                    answered && isPicked && !isRight && "text-asphalt-muted line-through"
                  )}
                >
                  {o}
                </button>
              )
            })}
          </div>

          {answered ? (
            <div aria-live="polite" className="flex flex-col gap-2">
              {typeof pct[q.id] === "number" ? (
                <div className="flex items-center gap-2.5 text-[15px] text-asphalt-muted">
                  <span aria-hidden className="flex h-1.5 flex-1 bg-asphalt-line">
                    <span className="bg-asphalt-foreground" style={{ width: `${pct[q.id]}%` }} />
                  </span>
                  {m.quizShare(pct[q.id] as number)}
                </div>
              ) : null}
              <p className="leading-relaxed">
                <strong>{picked === q.correct ? m.quizRight : m.quizWrong}</strong> {q.explain}
              </p>
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => openSource({ domain: "participation", id: `quiz:${q.id}` }, q.source.label)}
                  className="flex min-h-11 items-center gap-1 text-left text-[15px] text-asphalt-muted underline"
                >
                  {m.quizMore(q.source.label)}
                  <FileText aria-hidden className="size-3.5" />
                </button>
                <Button className="min-h-11" onClick={() => save({ ...p, at: p.at + 1 })}>
                  {p.at + 1 < questions.length ? m.quizNext : m.quizFinish}
                </Button>
              </div>
            </div>
          ) : null}
          {!q.reviewed ? <p className="text-sm text-asphalt-muted">{m.quizUnreviewed}</p> : null}
        </>
      )}
    </section>
  )
}
