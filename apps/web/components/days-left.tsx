"use client"

import { todayIso, type ListItem } from "@workspace/shared-kernel"

import { useApp } from "@/components/providers"
import { TEXT_LINK } from "@/components/chip"
import { daysLeft } from "@/lib/days-left"
import { trackOut } from "@/lib/track"

/** Something you can take part in now: the days you have left, what it is, and the way in. Takes the colours of the field it sits on. */
export function DaysLeft({ item }: { item: ListItem }) {
  const { m, t, openSheet } = useApp()
  const n = daysLeft(item, todayIso())
  const v = item.view
  const open = () => openSheet({ ...v, stage: v.stage ?? item.stage, topics: v.topics ?? item.topics, step: v.step ?? item.step })
  return (
    <article className="grid grid-cols-[76px_1fr] gap-3">
      <p className="font-heading font-semibold tabular-nums">
        {n === null ? null : n === 0 ? (
          <span className="text-[1.9rem] leading-none">{m.today}</span>
        ) : (
          <>
            <span className="block text-[3.5rem] leading-[0.86]">{n}</span>
            <span className="mt-1 block text-[17px] leading-tight font-medium">{m.days(n)}</span>
          </>
        )}
      </p>
      <div className="flex min-w-0 flex-col">
        <h3 className="font-sans text-[19px] leading-[1.22] hyphens-auto">{t(item.short) || v.title}</h3>
        {item.sub ? <p className="mt-1 text-[15px] leading-snug">{t(item.sub)}</p> : null}
        <div className="flex flex-wrap gap-x-6">
          {v.action ? (
            // Taking part happens on that site: a real way out, counted (/raus/…).
            <a href={v.action.url} target="_blank" rel="noreferrer" onClick={() => trackOut(v.action!.url)} className={TEXT_LINK}>
              {t(v.action.label)}
            </a>
          ) : null}
          <button type="button" onClick={open} className={TEXT_LINK}>
            {m.details}
          </button>
        </div>
      </div>
    </article>
  )
}
