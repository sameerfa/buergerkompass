"use client"

import * as React from "react"
import { ChevronRight, Info } from "lucide-react"
import type { ListItem } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemFooter,
  ItemGroup,
  ItemTitle,
} from "@workspace/ui/components/item"
import { useApp } from "@/components/providers"
import { StatusBadge } from "@/components/status-badge"

/** One row: tap opens the bottom sheet; the plain-language summary can be read in full right here. */
export function ListRow({ item }: { item: ListItem }) {
  const { t, m, openSheet } = useApp()
  const [open, setOpen] = React.useState(false)
  const v = item.view
  const about = t(v.about)

  return (
    <Item variant="outline" size="sm" className="bg-card">
      <button type="button" className="flex min-h-11 w-full items-start gap-2.5 text-left" onClick={() => openSheet(v)}>
        <ItemContent className="gap-1.5">
          <ItemTitle className="w-auto leading-snug">{t(item.short) || v.title}</ItemTitle>
          {item.sub ? <ItemDescription className="line-clamp-none">{t(item.sub)}</ItemDescription> : null}
          {v.status || v.badges?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {v.status ? (
                <StatusBadge tone={item.stage && item.stage !== "underway" ? item.stage : v.status.tone}>{t(v.status.label)}</StatusBadge>
              ) : null}
              {v.badges?.includes("grant") ? <StatusBadge tone="grant">{m.grantBadge}</StatusBadge> : null}
            </div>
          ) : null}
        </ItemContent>
        <ItemActions className="self-center">
          <ChevronRight aria-hidden className="text-muted-foreground" />
        </ItemActions>
      </button>
      {about ? (
        <ItemFooter className="flex-col items-start gap-1">
          <ItemDescription className={open ? "line-clamp-none text-foreground/80" : "line-clamp-2 text-foreground/80"}>{about}</ItemDescription>
          {about.length > 110 ? (
            <Button
              variant="link"
              size="sm"
              className="h-auto min-h-8 px-0"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? m.readLess : m.readMore}
            </Button>
          ) : null}
        </ItemFooter>
      ) : null}
    </Item>
  )
}

export function ListRows({ items }: { items: ListItem[] }) {
  return (
    <ItemGroup className="gap-2">
      {items.map((it) => (
        <ListRow key={it.id} item={it} />
      ))}
    </ItemGroup>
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
  hint,
  count,
  children,
  action,
}: {
  title: string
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
      {hint && showHint ? (
        <p id={hintId} className="-mt-1 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {children}
    </section>
  )
}
