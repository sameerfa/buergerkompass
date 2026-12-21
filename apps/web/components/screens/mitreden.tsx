"use client"

import { isDistrictOnly, todayIso, type ListItem } from "@workspace/shared-kernel"

import { DaysLeft } from "@/components/days-left"
import { ListRows, MoreRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenError, ScreenHeader, ScreenSkeleton, StaleNote, Stand } from "@/components/screen-state"
import { daysLeft, soonestFirst } from "@/lib/days-left"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = { live: ListItem[]; ended: ListItem[]; plans: ListItem[]; channels: ListItem[]; guide?: ListItem[]; stand: string | null }

/** What you can take part in, what ends first on top. The soonest one sits in the orange field. */
export function MitredenScreen() {
  const { area, m } = useApp()
  const { data, error, loading, stale, reload } = useScreen<Data>(`/api/screens/mitreden?${areaQuery(area!)}`)
  const today = todayIso()
  const [first, ...rest] = soonestFirst(data?.live ?? [], today)

  return (
    <div className="flex flex-col gap-9">
      <div>
        <ScreenHeader title={first && daysLeft(first, today) !== null ? m.joinHero : m.joinTitle} field="orange">
          <div className="pt-6 pb-4">{first ? <DaysLeft item={first} /> : data ? <p className="pb-2 text-[17px]">{m.noLive}</p> : null}</div>
        </ScreenHeader>
        {stale ? <StaleNote /> : null}
        {loading && !data ? <ScreenSkeleton /> : null}
        {error ? <ScreenError onRetry={reload} /> : null}
        {rest.map((s) => (
          <div key={s.id} className="-mx-5 border-b bg-card px-5 pt-5 pb-2">
            <DaysLeft item={s} />
          </div>
        ))}
      </div>

      {data ? (
        <>
          {data.guide?.length ? (
            <Section title={m.guideTitle} hint={m.guideHint}>
              <ListRows items={data.guide} />
            </Section>
          ) : null}

          {data.plans.length ? (
            <Section title={isDistrictOnly(area!) ? m.joinPlansBezirk : m.joinPlans} hint={m.joinPlansHint}>
              <MoreRows items={data.plans} />
            </Section>
          ) : null}

          <Section title={m.otherWays}>
            <ListRows items={data.channels} />
          </Section>

          {data.ended.length ? (
            <Section title={m.joinPast}>
              <MoreRows items={data.ended} first={3} />
            </Section>
          ) : null}

          <Stand iso={data.stand} />
        </>
      ) : null}
    </div>
  )
}
