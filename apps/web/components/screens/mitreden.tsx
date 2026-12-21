"use client"

import { isDistrictOnly, type ListItem } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Empty, EmptyDescription, EmptyHeader } from "@workspace/ui/components/empty"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { trackOut } from "@/lib/track"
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
          {/* No heading of its own: the screen title already says "Mitreden" (feedback 21.12.2026). */}
          <section className="flex flex-col gap-2.5">
            {data.live.length ? (
              <div className="flex flex-col gap-3">
                {data.live.map((s) => (
                  <article key={s.id} className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
                    {s.view.status ? <p className="text-[13px] font-semibold text-primary">{t(s.view.status.label)}</p> : null}
                    <h3 className="text-lg leading-snug">{t(s.short) || s.view.title}</h3>
                    {s.sub ? <p className="text-sm text-muted-foreground">{t(s.sub)}</p> : null}
                    {/* Stacked: the action labels are long ("Unterschriftenliste bei den Initiatoren") and must never push "Details" off screen. */}
                    <div className="flex flex-col gap-2 pt-1">
                      {s.view.action ? (
                        <Button asChild className="h-auto min-h-11 w-full rounded-full py-2.5 whitespace-normal">
                          {/* Taking part happens on that site: a real way out, counted (/raus/…). */}
                          <a href={s.view.action.url} target="_blank" rel="noreferrer" onClick={() => trackOut(s.view.action!.url)}>
                            {t(s.view.action.label)}
                          </a>
                        </Button>
                      ) : null}
                      <Button variant="outline" className="min-h-11 w-full rounded-full" onClick={() => openSheet(s.view)}>
                        {m.details}
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyDescription>{m.noLive}</EmptyDescription>
                </EmptyHeader>
              </Empty>
            )}
          </section>

          {data.guide?.length ? (
            <Section title={m.guideTitle} hint={m.guideHint}>
              <ul className="grid grid-cols-2 gap-2.5">
                {data.guide.map((g) => (
                  <li key={g.id}>
                    <button
                      type="button"
                      onClick={() => openSheet(g.view)}
                      className="flex h-full min-h-24 w-full flex-col gap-1 rounded-2xl border bg-card p-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    >
                      <span className="text-sm leading-snug font-semibold">{t(g.short) || g.view.title}</span>
                      {g.sub ? <span className="line-clamp-2 text-xs text-muted-foreground">{t(g.sub)}</span> : null}
                    </button>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {data.plans.length ? (
            <Section title={isDistrictOnly(area!) ? m.joinPlansBezirk : m.joinPlans} hint={m.joinPlansHint}>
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
