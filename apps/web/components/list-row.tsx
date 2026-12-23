"use client"

import * as React from "react"
import { Info } from "lucide-react"
import { todayIso, TOPIC_LABEL, viewOf, type ListItem } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"
import { useApp } from "@/components/providers"
import { TEXT_LINK } from "@/components/chip"
import { iconOf, NAMED_ICON } from "@/components/item-icon"
import { leadOf, type Lead } from "@/lib/lead"

/**
 * The big figure in front of a row: "400 m", "18. Dez.", "SPD". Figure and unit are two lines of their own, and the
 * column may grow and wrap: browsers that translate the page turn "18. Dez." into "December 18th".
 */
export function LeadFigure({ lead }: { lead: Lead }) {
  // "m", "km", "€" stay next to the figure; words ("Dez.", "Mio. €") go under it.
  const unit = (lead.small?.length ?? 9) <= 2
  return (
    <span translate="no" className="max-w-24 min-w-19 shrink-0 font-heading leading-none font-semibold wrap-anywhere tabular-nums">
      <span className={cn(unit ? "inline" : "block", lead.big.length > 6 ? "text-xl" : "text-[1.7rem]")}>{lead.big}</span>
      {unit ? " " : null}
      {lead.small ? <span className={cn("text-[17px] leading-tight font-medium text-muted-foreground", !unit && "mt-0.5 block")}>{lead.small}</span> : null}
    </span>
  )
}

/** What a row is about: the topic with its icon; without a topic, what kind of thing it is. */
function TopicLine({ item }: { item: ListItem }) {
  const { t } = useApp()
  const domain = item.view.ref.domain
  const topic = item.topics?.[0]
  if (!topic && (domain === "representation" || domain === "participation")) return null
  const Icon = iconOf(topic, item.stage, domain)
  return (
    <span className="mb-0.5 flex items-center gap-1.5 text-[15px] leading-tight font-medium">
      <Icon aria-hidden className="size-[18px] shrink-0" strokeWidth={2} />
      {topic ? t(TOPIC_LABEL[topic].short) : t(item.view.kind)}
    </span>
  )
}

/**
 * One row of any list: the figure that matters, the topic with its icon, the title, one or two quiet lines. No card, no badge.
 * The plain-language summary lives in the bottom sheet, one tap away.
 */
export function ListRow({ item, by, active = false, id }: { item: ListItem; by?: "auto" | "date"; active?: boolean; id?: string }) {
  const { t, m, lang, openSheet } = useApp()
  const v = item.view
  const { lead, sub } = leadOf(item, lang, todayIso(), by)
  const Named = item.icon ? NAMED_ICON[item.icon] : null
  const domain = v.ref.domain
  const near = v.badges?.includes("near") && item.distanceM === undefined && domain !== "representation"
  const line = [
    // Projects say where they stand; papers, people and surveys already have it in their own line.
    v.status && (domain === "projects" || domain === "funding") ? t(v.status.label) : null,
    sub,
    near ? m.nearBadge : null,
    v.badges?.includes("grant") && domain !== "funding" ? m.grantBadge : null,
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <li id={id}>
      <button
        type="button"
        className={cn(
          "flex min-h-14 w-full items-start gap-3 border-b px-5 py-3.5 text-left outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-inset",
          active && "bg-card"
        )}
        onClick={() => openSheet(viewOf(item))}
      >
        {lead ? <LeadFigure lead={lead} /> : Named ? <Named aria-hidden className="mt-0.5 size-7 shrink-0" strokeWidth={1.75} /> : null}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <TopicLine item={item} />
          <span className="line-clamp-3 text-[17px] leading-[1.25] font-semibold hyphens-auto">{t(item.short) || v.title}</span>
          {line ? <span className="line-clamp-2 text-[15px] leading-snug text-muted-foreground">{line}</span> : null}
        </span>
      </button>
    </li>
  )
}

/** Rows run to the screen edge, split by hairlines. */
export function ListRows({ items, by }: { items: ListItem[]; by?: "auto" | "date" }) {
  return (
    <ul className="-mx-5 border-t">
      {items.map((it) => (
        <ListRow key={it.id} item={it} by={by} />
      ))}
    </ul>
  )
}

/** Renders `page` items at a time and loads the next page when the end scrolls into view. */
export function InfiniteRows({ items, page = 15 }: { items: ListItem[]; page?: number }) {
  const { m } = useApp()
  const [count, setCount] = React.useState(page)
  const sentinel = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => setCount(page), [items, page])
  React.useEffect(() => {
    const el = sentinel.current
    if (!el || count >= items.length) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setCount((c) => c + page)
    }, { rootMargin: "400px" })
    io.observe(el)
    return () => io.disconnect()
  }, [count, items.length, page])

  return (
    <>
      <ListRows items={items.slice(0, count)} />
      {count < items.length ? (
        <div ref={sentinel} className="py-3 text-muted-foreground">
          {m.loadingMore}
        </div>
      ) : null}
    </>
  )
}

/** The first few rows; the rest unfold in place. */
export function MoreRows({ items, first = 5, by }: { items: ListItem[]; first?: number; by?: "auto" | "date" }) {
  const { m } = useApp()
  const [open, setOpen] = React.useState(false)
  return (
    <>
      <ListRows items={open ? items : items.slice(0, first)} by={by} />
      {!open && items.length > first ? (
        <button type="button" className={TEXT_LINK} onClick={() => setOpen(true)}>
          {m.showAll(items.length)}
        </button>
      ) : null}
    </>
  )
}

/**
 * A titled block. The title and the count carry the meaning; the explanation (`hint`)
 * sits behind a small info button so lists don't open with a paragraph.
 */
export function Section({
  title,
  sub,
  hint,
  count,
  children,
  action,
}: {
  title: string
  /** One short visible line under the title (where it matters which body or place this is). */
  sub?: string
  hint?: string
  count?: number
  children: React.ReactNode
  action?: React.ReactNode
}) {
  const { m } = useApp()
  const [showHint, setShowHint] = React.useState(false)
  const hintId = React.useId()

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="text-[1.65rem] hyphens-auto">{title}</h2>
          {count !== undefined ? <span className="pl-1 font-heading text-xl font-medium text-muted-foreground tabular-nums">{count}</span> : null}
          {hint ? (
            <Button
              variant="ghost"
              size="icon"
              className="-my-2 size-11 shrink-0 text-muted-foreground"
              aria-label={m.infoAria}
              aria-expanded={showHint}
              aria-controls={hintId}
              onClick={() => setShowHint((o) => !o)}
            >
              <Info aria-hidden />
            </Button>
          ) : null}
        </div>
        {action}
      </div>
      {sub ? <p className="-mt-2 text-muted-foreground">{sub}</p> : null}
      {hint && showHint ? (
        <p id={hintId} className="-mt-1 bg-secondary px-3 py-2.5 text-[15px]">
          {hint}
        </p>
      ) : null}
      {children}
    </section>
  )
}
