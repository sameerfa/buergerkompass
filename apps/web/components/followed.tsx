"use client"

import * as React from "react"
import { FileText, Loader2 } from "lucide-react"
import { formatDate, type Localized } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { useApp } from "@/components/providers"
import { StatusBadge } from "@/components/status-badge"
import { useWatchList } from "@/lib/watch"

type State = { id: string; title: string; count: number; latest: { label: Localized; date: string | null; url: string } }

/** "Beobachtet": followed matters with what's new since the last look (These 12, Stufe 3). */
export function Followed() {
  const { m, t, openSource } = useApp()
  const { list, markSeen } = useWatchList()
  const [state, setState] = React.useState<Map<string, State> | null>(null)
  const ids = list.map((w) => w.id).join(",")

  React.useEffect(() => {
    if (!ids) {
      setState(new Map())
      return
    }
    let live = true
    setState(null)
    fetch(`/api/watch?ids=${encodeURIComponent(ids)}`)
      .then((r) => (r.ok ? r.json() : { state: [] }))
      .then((d: { state: State[] }) => live && setState(new Map(d.state.map((s) => [s.id, s]))))
      .catch(() => live && setState(new Map()))
    return () => {
      live = false
    }
  }, [ids])

  return (
    <Card>
      <CardHeader>
        <CardTitle>{m.followTitle}</CardTitle>
        <CardDescription>{m.followHint}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!list.length ? <p className="text-sm text-muted-foreground">{m.followEmpty}</p> : null}
        {list.length && state === null ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {m.loading}
          </p>
        ) : null}
        {state
          ? list.map((w) => {
              const s = state.get(w.id)
              const fresh = s && s.count > w.seenCount
              return (
                <div key={w.id} className="flex flex-col gap-1 border-t pt-3 first:border-t-0 first:pt-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium leading-snug">{s?.title ?? w.title}</p>
                    {fresh ? <StatusBadge tone="open">{m.followNew}</StatusBadge> : null}
                  </div>
                  {s ? (
                    <p className="text-sm text-muted-foreground">
                      {t(s.latest.label)}
                      {s.latest.date ? ` · ${t(formatDate(s.latest.date))}` : ""}
                    </p>
                  ) : null}
                  {!fresh && s ? <p className="text-xs text-muted-foreground">{m.followNone}</p> : null}
                  <div className="flex gap-2 pt-1">
                    {s ? (
                      // The newest paper, read here in the app (the sheet links out only if asked).
                      <Button
                        variant="outline"
                        className="min-h-11 flex-1 justify-between"
                        onClick={() => openSource({ domain: "decisions", id: s.latest.url }, `${t(s.latest.label)} · ${s.title}`)}
                      >
                        {m.followOpen}
                        <FileText aria-hidden />
                      </Button>
                    ) : null}
                    {fresh ? (
                      <Button variant="secondary" className="min-h-11" onClick={() => markSeen(w.id, s.count)}>
                        {m.followSeen}
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })
          : null}
      </CardContent>
    </Card>
  )
}
