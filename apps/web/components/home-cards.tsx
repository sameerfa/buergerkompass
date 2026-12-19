"use client"

import { Info, SquareParking } from "lucide-react"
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
 * Who is behind it, in one short word for the card (the sheet has the full name): the Bürgerschaft for
 * the city parliament, the Bezirk when the district council decides, the Bezirksamt for its answers and updates.
 */
export function whoShort(item: ListItem, m: ReturnType<typeof useApp>["m"]): string | null {
  const v = item.view
  if (v.ref.domain === "parliament") return m.who.city
  if (v.ref.domain !== "decisions") return null
  const fact = (de: string) => v.facts.some((f) => f.label.de === de)
  if (fact("Wer entscheidet?")) return m.who.bezirk
  return m.who.office
}

/** First sentence of a text, for the info card when there is no "Was heißt das für dich?". */
function firstSentence(text: string): string {
  const m = text.match(/^.*?[.!?](?=\s|$)/s)
  return (m ? m[0] : text).trim()
}

/**
 * "Neu seit …" card (design E, card types agreed 17.12.2026). Fixed size so the next card peeks in; the
 * bottom line always says something:
 * 1. a matter on its way to a decision: the four-step bar and the step in words;
 * 2. decided: the bar up to "Entschieden", in bold;
 * 3. info from the office (no step, no stage): its own quieter tone, the sentence for you, "Nur zur Info";
 * 4. question and answer: who asked and that it is answered (the sub line).
 */
/** `seen`: in "Zuletzt bei dir" nothing is new, so the event line is grey, not red (red is only for new things and Mitreden). */
export function NewsCard({ item, seen = false }: { item: ListItem; seen?: boolean }) {
  const { t, m, openSheet } = useApp()
  const v = item.view
  const event = v.status?.label ? t(v.status.label) : t(v.kind)
  const open = () => openSheet({ ...v, stage: v.stage ?? item.stage, topics: v.topics ?? item.topics, step: v.step ?? item.step })
  const title = t(item.short) || v.title
  const who = whoShort(item, m)
  const base =
    "flex h-40 w-72 shrink-0 snap-start flex-col gap-2 overflow-hidden rounded-2xl border p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"

  if (!item.step && !item.stage) {
    const line = v.forYou ? t(v.forYou) : v.about ? firstSentence(t(v.about)) : null
    return (
      <button type="button" onClick={open} className={cn(base, "bg-secondary")}>
        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
          <Info aria-hidden className="size-3.5 shrink-0" />
          <span className="line-clamp-2 leading-snug">{event}</span>
        </span>
        <span className="line-clamp-2 font-heading text-[17px] leading-snug font-semibold">{title}</span>
        {line ? <span className="line-clamp-2 min-h-0 flex-1 text-sm leading-snug text-foreground/80">{line}</span> : <span className="flex-1" />}
        <span className="text-xs text-muted-foreground">
          {m.infoOnly}
          {who ? ` · ${who}` : ""}
        </span>
      </button>
    )
  }

  const bar = barOf(item.step, item.stage)
  const word = item.step === "fragen" ? null : stepWord(item, m)
  return (
    <button type="button" onClick={open} className={cn(base, "bg-card")}>
      <span className={cn("line-clamp-2 text-[13px] leading-snug font-semibold", seen ? "text-muted-foreground" : "text-primary")}>{event}</span>
      <span className={cn("flex-1 font-heading text-lg leading-snug font-semibold", event.length > 34 ? "line-clamp-2" : "line-clamp-3")}>{title}</span>
      {item.step === "fragen" ? (
        item.sub || who ? (
          <span className="line-clamp-1 text-[13px] text-muted-foreground">{[item.sub ? t(item.sub) : null, who].filter(Boolean).join(" · ")}</span>
        ) : null
      ) : word ? (
        <span className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          {bar ? <StepBar filled={bar} /> : null}
          <span className={item.step === "entschieden" ? "font-semibold text-foreground" : undefined}>{word}</span>
          {who ? <span className="truncate">· {who}</span> : null}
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
      className="flex min-h-20 w-64 shrink-0 snap-start flex-col gap-1 rounded-2xl border border-foreground/80 p-3.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      {v.status?.label ? <span className="line-clamp-1 text-[13px] font-semibold text-primary">{t(v.status.label)}</span> : null}
      <span className="line-clamp-3 text-[15px] leading-snug font-semibold">{t(item.short) || v.title}</span>
    </button>
  )
}

/** A horizontal, swipeable row that runs to the screen edge. */
/** The traffic orders of the police, bundled: one quiet card instead of many; a tap shows them all in the row. */
export function OrdersCard({ items, count, onOpen }: { items: ListItem[]; count: number; onOpen: () => void }) {
  const { t, m } = useApp()
  const names = items.slice(0, 3).map((i) => t(i.short) || i.view.title).join(", ")
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex h-40 w-72 shrink-0 snap-start flex-col gap-1.5 rounded-2xl border bg-secondary p-4 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
        <SquareParking aria-hidden className="size-3.5 shrink-0" />
        {m.ordersKind}
      </span>
      <span className="font-heading text-lg leading-snug font-semibold">{m.ordersTitle(count)}</span>
      <span className="line-clamp-2 flex-1 text-[13px] text-muted-foreground">{names}{count > 3 ? " …" : ""}</span>
      <span className="text-[13px] font-semibold">{m.ordersOpen(count)}</span>
    </button>
  )
}

export function Shelf({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div aria-label={label} className="-mx-4 flex snap-x gap-3 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none]">
      {children}
    </div>
  )
}
