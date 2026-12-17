"use client"

import type { ListItem, Stage, Step } from "@workspace/shared-kernel"

import { cn } from "@workspace/ui/lib/utils"
import { useApp } from "@/components/providers"

/** Position on the four-step bar (Gefordert, In Beratung, Entschieden, Umgesetzt); null = no bar (questions, updates). */
export function barOf(step?: Step, stage?: Stage): number | null {
  switch (step) {
    case "gefordert":
      return 1
    case "beratung":
      return 2
    case "entschieden":
    case "umsetzung":
      return 3
    case "fertig":
      return 4
  }
  if (stage === "planned") return 2
  if (stage === "underway") return 3
  if (stage === "done") return 4
  return null
}

/** Four short segments; the label next to it says the step in words, so colour is never the only signal. */
export function StepBar({ filled, className }: { filled: number; className?: string }) {
  return (
    <span aria-hidden className={cn("grid w-16 shrink-0 grid-cols-4 gap-[3px]", className)}>
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={cn("h-1 rounded-full", i <= filled ? "bg-foreground" : "bg-border")} />
      ))}
    </span>
  )
}

function stepWord(item: ListItem, m: ReturnType<typeof useApp>["m"]): string | null {
  if (item.step && item.step !== "fragen") return m.step[item.step]
  if (item.stage) return m.stageWord[item.stage]
  return null
}

/**
 * "Neu seit …" card (design E): what happened in red, one sentence on what it is about, where it stands.
 * Fixed width so the next card peeks in from the right and invites a swipe.
 */
export function NewsCard({ item }: { item: ListItem }) {
  const { t, m, openSheet } = useApp()
  const v = item.view
  const event = v.status?.label ? t(v.status.label) : t(v.kind)
  const bar = barOf(item.step, item.stage)
  const word = stepWord(item, m)
  return (
    <button
      type="button"
      onClick={() => openSheet({ ...v, stage: v.stage ?? item.stage, topics: v.topics ?? item.topics, step: v.step ?? item.step })}
      className="flex h-44 w-72 shrink-0 snap-start flex-col gap-2 rounded-2xl border bg-card p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span className="line-clamp-1 text-[13px] font-semibold text-primary">{event}</span>
      <span className="line-clamp-3 flex-1 font-heading text-lg leading-snug font-semibold">{t(item.short) || v.title}</span>
      {word ? (
        <span className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          {bar ? <StepBar filled={bar} /> : null}
          {word}
        </span>
      ) : null}
    </button>
  )
}

/** "Jetzt mitreden" card: the deadline or date first, then what it is. */
export function JoinCard({ item }: { item: ListItem }) {
  const { t, openSheet } = useApp()
  const v = item.view
  return (
    <button
      type="button"
      onClick={() => openSheet({ ...v, stage: v.stage ?? item.stage, topics: v.topics ?? item.topics, step: v.step ?? item.step })}
      className="flex min-h-24 w-64 shrink-0 snap-start flex-col gap-1.5 rounded-2xl border border-foreground/80 p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {v.status?.label ? <span className="line-clamp-1 text-[13px] font-semibold text-primary">{t(v.status.label)}</span> : null}
      <span className="line-clamp-3 text-[15px] leading-snug font-semibold">{t(item.short) || v.title}</span>
    </button>
  )
}

/** A horizontal, swipeable row that runs to the screen edge. */
export function Shelf({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div aria-label={label} className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none]">
      {children}
    </div>
  )
}
