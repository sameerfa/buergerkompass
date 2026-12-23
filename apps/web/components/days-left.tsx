"use client"

import { todayIso, viewOf, type ListItem } from "@workspace/shared-kernel"

import { useApp } from "@/components/providers"
import { TEXT_LINK } from "@/components/chip"
import { daysLeft } from "@/lib/days-left"
import { trackOut } from "@/lib/track"

/** Something you can take part in now: the days you have left, what it is, and the way in. Takes the colours of the field it sits on. */
export function DaysLeft({ item }: { item: ListItem }) {
  const { m, t, openSheet } = useApp()
  const n = daysLeft(item, todayIso())
  const v = item.view
  const open = () => openSheet(viewOf(item))
  return (
    <article className="flex gap-3">
      <p className="max-w-24 min-w-19 shrink-0 font-heading font-semibold wrap-anywhere tabular-nums">
        {n === null ? null : n === 0 ? (
          <span className="text-[1.9rem] leading-none">{m.today}</span>
        ) : (
          <>
            <span className="block text-[3.5rem] leading-[0.86]">{n}</span>
            <span className="mt-1 block text-[17px] leading-tight font-medium">{m.days(n)}</span>
          </>
        )}
      </p>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* The title opens our own details; the way out to the other site comes last. */}
        <h3 className="font-sans text-[19px] leading-[1.22] hyphens-auto">
          <button type="button" onClick={open} className="-my-2.5 w-full py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-current">
            {t(item.short) || v.title}
          </button>
        </h3>
        {item.sub ? <p className="mt-1 text-[15px] leading-snug">{t(item.sub)}</p> : null}
        <div className="flex flex-wrap gap-x-6">
          <button type="button" onClick={open} className={TEXT_LINK}>
            {m.details}
          </button>
          {v.action ? (
            // Taking part happens on that site: a real way out, counted (/raus/…).
            <a href={v.action.url} target="_blank" rel="noreferrer" onClick={() => trackOut(v.action!.url)} className={TEXT_LINK}>
              {t(v.action.label)}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  )
}
