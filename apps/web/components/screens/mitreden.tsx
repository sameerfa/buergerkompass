"use client"

import type { ListItem } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { StatusBadge } from "@/components/status-badge"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { live: ListItem[]; ended: ListItem[]; plans: ListItem[]; channels: ListItem[]; guide?: ListItem[]; stand: string | null }

export function MitredenScreen() {
  const { area, m, t, openSheet } = useApp()
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/mitreden?${areaQuery(area!)}`)

  return (
    <div className="flex flex-col gap-5">
      <ScreenHeader title={m.joinTitle} />
      {stale ? <StaleNote /> : null}
      {loading && !data ? <ScreenSkeleton /> : null}
      {error ? <ScreenError onRetry={reload} /> : null}

      {data ? (
        <>
          {data.guide?.length ? (
            <Section title={m.guideTitle} hint={m.guideHint}>
              <ListRows items={data.guide} />
            </Section>
          ) : null}

          <Section title={m.joinNow}>
            {data.live.length ? (
              <div className="flex flex-col gap-3">
                {data.live.map((s) => (
                  <Card key={s.id} className="gap-3 border-act/30 bg-act-bg py-4">
                    <CardHeader className="px-4">
                      <CardDescription>{t(s.view.kind)}</CardDescription>
                      <CardTitle className="leading-snug">{s.view.title}</CardTitle>
                      <div className="pt-1">
                        {s.view.status ? <StatusBadge tone={s.view.status.tone}>{t(s.view.status.label)}</StatusBadge> : null}
                      </div>
                    </CardHeader>
                    {s.sub ? <CardContent className="px-4 text-sm text-muted-foreground">{t(s.sub)}</CardContent> : null}
                    <CardFooter className="gap-2 px-4">
                      {s.view.action ? (
                        <Button asChild className="min-h-11 flex-1">
                          <a href={s.view.action.url} target="_blank" rel="noreferrer">
                            {t(s.view.action.label)}
                          </a>
                        </Button>
                      ) : null}
                      <Button variant="outline" className="min-h-11" onClick={() => openSheet(s.view)}>
                        {m.details}
                      </Button>
                    </CardFooter>
                  </Card>
                ))}
              </div>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyDescription>{m.noLive}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </Section>

          {data.plans.length ? (
            <Section title={m.joinPlans} hint={m.joinPlansHint}>
              <ListRows items={data.plans} />
            </Section>
          ) : null}

          <Section title={m.otherWays}>
            <ListRows items={data.channels} />
          </Section>

          {data.ended.length ? (
            <Section title={m.joinPast}>
              <ListRows items={data.ended} />
            </Section>
          ) : null}

          <Stand iso={data.stand} />
        </>
      ) : null}
    </div>
  )
}
