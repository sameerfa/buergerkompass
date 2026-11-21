"use client"

import { ChevronRight } from "lucide-react"
import type { ListItem } from "@workspace/shared-kernel"

import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@workspace/ui/components/item"
import { useApp } from "@/components/providers"
import { StatusBadge } from "@/components/status-badge"

export function ListRow({ item }: { item: ListItem }) {
  const { t, m, openSheet } = useApp()
  const v = item.view
  return (
    <Item asChild variant="outline" size="sm" className="min-h-11 bg-card">
      <button type="button" className="w-full text-left" onClick={() => openSheet(v)}>
        <ItemContent className="gap-1.5">
          <ItemTitle className="leading-snug">{t(item.short) || v.title}</ItemTitle>
          {item.sub ? <ItemDescription>{t(item.sub)}</ItemDescription> : null}
          {v.status || v.badges?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {v.status ? <StatusBadge tone={item.stage && item.stage !== "underway" ? item.stage : v.status.tone}>{t(v.status.label)}</StatusBadge> : null}
              {v.badges?.includes("grant") ? <StatusBadge tone="grant">{m.grantBadge}</StatusBadge> : null}
            </div>
          ) : null}
        </ItemContent>
        <ItemActions>
          <ChevronRight aria-hidden className="text-muted-foreground" />
        </ItemActions>
      </button>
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

export function Section({ title, hint, children, action }: { title: string; hint?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}
