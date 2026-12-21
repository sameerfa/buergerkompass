"use client"

import Link from "next/link"
import { ChevronRight, Euro, Landmark } from "lucide-react"

import { DailyQuiz } from "@/components/daily-quiz"
import { GuessCard } from "@/components/guess-card"
import { useApp } from "@/components/providers"
import { ScreenHeader } from "@/components/screen-state"
import type { Guess } from "@/lib/guess"
import { areaQuery, useScreen } from "@/lib/use-screen"

/** "Verstehen": background knowledge, one tap away. Parties and tax money keep their own screens for now. */
export function VerstehenScreen() {
  const { m, area } = useApp()
  // "Schätz mal" lives here, next to the quiz (feedback 21.12.2026), no longer only under Steuergeld.
  const { data } = useScreen<{ guess: Guess | null }>(`/api/screens/verstehen?${areaQuery(area!)}`)
  const links = [
    { href: "/parteien", icon: Landmark, title: m.understandParties, sub: m.understandPartiesSub },
    { href: "/steuergeld", icon: Euro, title: m.understandMoney, sub: m.understandMoneySub },
  ]
  return (
    <div className="flex flex-col gap-5">
      <ScreenHeader title={m.understandTitle} sub={m.understandSub} />
      <DailyQuiz />
      {data?.guess ? <GuessCard key={data.guess.week} guess={data.guess} /> : null}
      <ul className="flex flex-col gap-3">
        {links.map(({ href, icon: Icon, title, sub }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-16 items-center gap-3.5 rounded-2xl border bg-card px-4 py-3.5">
              <Icon aria-hidden className="size-6 shrink-0 text-primary" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-heading text-lg leading-snug font-semibold">{title}</span>
                <span className="text-sm text-muted-foreground">{sub}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
