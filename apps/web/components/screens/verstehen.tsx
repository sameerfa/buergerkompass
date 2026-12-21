"use client"

import Link from "next/link"
import { ArrowRight, Euro, Landmark } from "lucide-react"

import { DailyQuiz } from "@/components/daily-quiz"
import { GuessCard } from "@/components/guess-card"
import { useApp } from "@/components/providers"
import { ScreenHeader } from "@/components/screen-state"
import type { Guess } from "@/lib/guess"
import { areaQuery, useScreen } from "@/lib/use-screen"

/** "Verstehen": background knowledge. The two big subjects first, then the quiz and the weekly guess. */
export function VerstehenScreen() {
  const { m, area } = useApp()
  // "Schätz mal" lives here, next to the quiz (feedback 21.12.2026), no longer only under Steuergeld.
  const { data } = useScreen<{ guess: Guess | null }>(`/api/screens/verstehen?${areaQuery(area!)}`)
  const links = [
    { href: "/parteien", icon: Landmark, title: m.understandParties, sub: m.understandPartiesSub },
    { href: "/steuergeld", icon: Euro, title: m.understandMoney, sub: m.understandMoneySub },
  ]
  return (
    <div className="flex flex-col gap-7">
      <ScreenHeader title={m.understandTitle} sub={m.understandSub} />
      <ul className="-mx-5 border-t">
        {links.map(({ href, icon: Icon, title, sub }) => (
          <li key={href} className="border-b">
            <Link href={href} className="flex min-h-20 items-center gap-4 px-5 py-4 outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset">
              <Icon aria-hidden className="size-8 shrink-0" strokeWidth={1.75} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-heading text-[1.65rem] leading-[1.08] font-semibold">{title}</span>
                <span className="text-muted-foreground">{sub}</span>
              </span>
              <ArrowRight aria-hidden className="size-6 shrink-0" strokeWidth={1.75} />
            </Link>
          </li>
        ))}
      </ul>
      <div>
        <DailyQuiz />
        {data?.guess ? <GuessCard key={data.guess.week} guess={data.guess} /> : null}
      </div>
    </div>
  )
}
