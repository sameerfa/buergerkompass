"use client"

import * as React from "react"
import { ExternalLink } from "lucide-react"
import type { ListItem, Localized } from "@workspace/shared-kernel"

import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote } from "@/components/screen-state"
import { StatusBadge } from "@/components/status-badge"
import { useScreen } from "@/lib/use-screen"

type PartyCardData = { key: string; name: string; seats: number; mine: boolean; points: Localized[]; na: boolean }
type Topic = { key: string; label: Localized; source: { label: Localized; url: string }; cards: PartyCardData[] }
type Data = { mps: ListItem[]; topics: Topic[] }

export function ParteienScreen() {
  const { area, m, t } = useApp()
  const wk = area!.wkBu
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/parteien?${wk ? `wkBu=${encodeURIComponent(wk)}` : ""}`)
  const [topic, setTopic] = React.useState("wohnen")
  const current = data?.topics.find((x) => x.key === topic) ?? data?.topics[0]

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeader title={m.partiesTitle} sub={m.partiesSub} />
      {stale ? <StaleNote /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <>
          <Section title={m.mpsTitle} hint={m.mpsSub(wk)}>
            {data.mps.length ? <ListRows items={data.mps} /> : <p className="text-sm text-muted-foreground">{m.mpsNone}</p>}
          </Section>

          <Section title={m.topicsTitle} hint={m.topicsSub}>
            <ToggleGroup
              type="single"
              variant="outline"
              value={current?.key}
              onValueChange={(v) => v && setTopic(v)}
              className="flex w-full flex-wrap justify-start"
            >
              {data.topics.map((x) => (
                <ToggleGroupItem key={x.key} value={x.key} className="min-h-11 flex-none px-3">
                  {t(x.label)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>

            {current ? (
              <div className="flex flex-col gap-3">
                {current.cards.map((c) => (
                  <Card key={c.key} className="gap-2 py-4">
                    <CardHeader className="px-4">
                      <CardTitle className="flex items-baseline justify-between gap-3">
                        <span>{c.name}</span>
                        <span className="text-xs font-normal text-muted-foreground">
                          {c.seats} {m.seats}
                        </span>
                      </CardTitle>
                      {c.mine ? (
                        <div>
                          <StatusBadge tone="open">{m.yourMp}</StatusBadge>
                        </div>
                      ) : null}
                    </CardHeader>
                    <CardContent className="px-4 text-sm">
                      {c.na ? (
                        <p className="text-muted-foreground">– {m.naParty}</p>
                      ) : (
                        <ul className="list-disc space-y-1 pl-5">
                          {c.points.map((p) => (
                            <li key={p.de}>{t(p)}</li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                  </Card>
                ))}
                <a
                  href={current.source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center gap-1 text-xs text-muted-foreground underline"
                >
                  {t(current.source.label)}
                  <ExternalLink aria-hidden className="size-3" />
                </a>
              </div>
            ) : null}
          </Section>
        </>
      ) : null}
    </div>
  )
}
