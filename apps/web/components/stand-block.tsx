"use client"

import * as React from "react"
import { Check, FileText } from "lucide-react"
import type { Localized } from "@workspace/shared-kernel"

import { TEXT_LINK } from "@/components/chip"
import { useApp } from "@/components/providers"
import type { Stand, StandEntry } from "@/lib/stand"

/** The steps as a bar: small, for the folded block. */
function Bar({ stand }: { stand: Stand }) {
  const { t } = useApp()
  const cols = { gridTemplateColumns: `repeat(${stand.steps.length}, minmax(0, 1fr))` }
  return (
    <ol className="grid gap-1 text-[15px] text-muted-foreground" style={cols}>
      {stand.steps.map((s, i) => (
        <li
          key={s.key}
          aria-current={i === stand.current ? "step" : undefined}
          className={`min-w-0 border-t-8 pt-1.5 wrap-anywhere hyphens-auto ${s.done ? "border-foreground" : "border-border"} ${i === stand.current ? "font-semibold text-foreground" : ""}`}
        >
          {t(s.label)}
        </li>
      ))}
    </ol>
  )
}

/** The steps top to bottom: ticked when reached, each paper opens its source, the date on the right. */
function Steps({ stand, onOpen }: { stand: Stand; onOpen: (e: StandEntry, step: Localized) => void }) {
  const { m, t } = useApp()
  return (
    <ol className="flex flex-col">
      {stand.steps.map((s, i) => (
        <li key={s.key} aria-current={i === stand.current ? "step" : undefined} className="flex gap-3">
          <div aria-hidden className="flex w-6 shrink-0 flex-col items-center">
            {s.done ? (
              <span className="flex size-6 items-center justify-center rounded-full bg-foreground text-background">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            ) : (
              <span className="size-6 rounded-full border-2 border-input" />
            )}
            {i < stand.steps.length - 1 ? <span className="w-0.5 flex-1 bg-border" /> : null}
          </div>
          <div className="flex min-w-0 flex-1 flex-col pb-3">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className={s.done ? "font-semibold" : "font-semibold text-muted-foreground"}>{t(s.label)}</span>
              <span className="text-[15px] text-muted-foreground tabular-nums">
                {s.done ? (s.entries.length === 1 && s.entries[0]!.date ? t(s.entries[0]!.date) : null) : stand.unknown ? m.standUnknown : m.standPending}
              </span>
            </p>
            {s.entries.map((e, j) => (
              <div key={j} className="flex items-center justify-between gap-3">
                {e.source ? (
                  <button
                    type="button"
                    onClick={() => onOpen(e, s.label)}
                    className="flex min-h-11 min-w-0 items-center gap-1.5 text-left underline decoration-muted-foreground/60 underline-offset-4 outline-none hover:decoration-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  >
                    <span className="min-w-0 wrap-anywhere">{t(e.label)}</span>
                    <FileText aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                  </button>
                ) : (
                  <span className="py-1 wrap-anywhere text-muted-foreground">{t(e.label)}</span>
                )}
                {s.entries.length > 1 && e.date ? <span className="shrink-0 text-[15px] text-muted-foreground tabular-nums">{t(e.date)}</span> : null}
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** "Wo steht es?" and the sources in one block: folded a bar and a sentence, open the steps with their papers. */
export function StandBlock({ stand, title, next, onOpen }: { stand: Stand; title: string; next?: Localized; onOpen: (e: StandEntry, step: Localized) => void }) {
  const { m, t } = useApp()
  const [open, setOpen] = React.useState(false)
  const papers = stand.steps.some((s) => s.entries.length > 0)
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-[1.65rem]">{title}</h3>
      {open ? <Steps stand={stand} onOpen={onOpen} /> : <Bar stand={stand} />}
      {next ? <p className="text-[17px] leading-relaxed">{t(next)}</p> : null}
      {papers ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={TEXT_LINK}>
          {open ? m.standClose : m.standOpen}
        </button>
      ) : null}
    </section>
  )
}
