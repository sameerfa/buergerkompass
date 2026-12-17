"use client"

import * as React from "react"
import { ChevronRight, Info, MapPinOff } from "lucide-react"
import type { ListItem } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@workspace/ui/components/item"
import { ItemIcon } from "@/components/item-icon"
import { useApp } from "@/components/providers"
import { StatusBadge } from "@/components/status-badge"

function initials(name: string): string {
  const parts = name.replace(/^((Dr|Prof)\.\s+)+/, "").split(/\s+/).filter(Boolean)
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "")).toUpperCase()
}

/**
 * One row, scannable at a glance: stage icon, short title, one line of facts, status.
 * The plain-language summary lives in the bottom sheet, one tap away.
 * `mapTag`: on screens with a map, rows without a location say so, so a missing pin is never a mystery.
 */
export function ListRow({ item, mapTag = false }: { item: ListItem; mapTag?: boolean }) {
  const { t, m, openSheet } = useApp()
  const v = item.view
  const offMap = mapTag && !item.point

  return (
    <Item asChild variant="outline" size="sm" className="bg-card">
      <button
        type="button"
        className="min-h-14 w-full text-left"
        onClick={() => openSheet({ ...v, stage: v.stage ?? item.stage, topics: v.topics ?? item.topics, step: v.step ?? item.step })}
      >
        <ItemMedia>
          {v.ref.domain === "representation" ? (
            // People get initials, never a photo.
            <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-secondary-foreground">
              {initials(v.title)}
            </span>
          ) : (
            <ItemIcon topic={item.topics?.[0]} stage={item.stage} domain={v.ref.domain} />
          )}
        </ItemMedia>
        <ItemContent className="min-w-0 gap-1">
          <ItemTitle className="line-clamp-2 w-auto leading-snug">{t(item.short) || v.title}</ItemTitle>
          {item.sub ? <ItemDescription className="line-clamp-1">{t(item.sub)}</ItemDescription> : null}
          {/* Papers say who and what in the sub-line already; their type badge would repeat it. */}
          {(v.status && !["decisions", "parliament"].includes(v.ref.domain)) || v.badges?.length || offMap ? (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {v.status && !["decisions", "parliament"].includes(v.ref.domain) ? (
                <StatusBadge tone={item.stage && item.stage !== "underway" ? item.stage : v.status.tone}>{t(v.status.label)}</StatusBadge>
              ) : null}
              {v.badges?.includes("near") ? <StatusBadge tone="near">{m.nearBadge}</StatusBadge> : null}
              {v.badges?.includes("grant") ? <StatusBadge tone="grant">{m.grantBadge}</StatusBadge> : null}
              {offMap ? (
                <StatusBadge tone="near">
                  <MapPinOff aria-hidden className="size-3" />
                  {m.offMapBadge}
                </StatusBadge>
              ) : null}
            </div>
          ) : null}
        </ItemContent>
        <ItemActions className="self-center">
          <ChevronRight aria-hidden className="text-muted-foreground" />
        </ItemActions>
      </button>
    </Item>
  )
}

export function ListRows({ items, mapTag = false }: { items: ListItem[]; mapTag?: boolean }) {
  return (
    <ItemGroup className="gap-2">
      {items.map((it) => (
        <ListRow key={it.id} item={it} mapTag={mapTag} />
      ))}
    </ItemGroup>
  )
}

/** Renders `page` items at a time and loads the next page when the end scrolls into view. */
export function InfiniteRows({ items, page = 15, mapTag = false }: { items: ListItem[]; page?: number; mapTag?: boolean }) {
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
      <ListRows items={items.slice(0, count)} mapTag={mapTag} />
      {count < items.length ? (
        <div ref={sentinel} className="py-3 text-center text-sm text-muted-foreground">
          {m.loadingMore}
        </div>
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
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1">
          <h2 className="text-lg font-semibold">{title}</h2>
          {count !== undefined ? <span className="pl-1 text-sm text-muted-foreground tabular-nums">{count}</span> : null}
          {hint ? (
            <Button
              variant="ghost"
              size="icon"
              className="size-11 text-muted-foreground"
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
      {sub ? <p className="-mt-2 text-sm text-muted-foreground">{sub}</p> : null}
      {hint && showHint ? (
        <p id={hintId} className="-mt-1 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {children}
    </section>
  )
}
