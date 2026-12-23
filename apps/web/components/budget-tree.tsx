"use client"

import * as React from "react"
import { ChevronRight, Minus, Plus } from "lucide-react"
import type { BudgetNode, SurplusItem } from "@workspace/budget"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { Progress } from "@workspace/ui/components/progress"
import { useApp } from "@/components/providers"

type Fmt = { mio: (n: number) => string; eur: (n: number) => string }

function useFmt(): Fmt {
  const { lang } = useApp()
  const loc = lang === "de" ? "de-DE" : "en-GB"
  return React.useMemo(
    () => ({
      mio: (n: number) => {
        const abs = Math.abs(n)
        if (abs >= 1000) return lang === "de" ? `${(n / 1000).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Mrd. €` : `€${(n / 1000).toLocaleString(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}bn`
        const s = n.toLocaleString(loc, { minimumFractionDigits: abs < 10 ? 1 : 0, maximumFractionDigits: 1 })
        return lang === "de" ? `${s} Mio. €` : `€${s}m`
      },
      eur: (n: number) => (n < 1 ? (lang === "de" ? "< 1 €" : "< €1") : new Intl.NumberFormat(loc, { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)),
    }),
    [lang, loc]
  )
}

/** Blocks with their own height; the other areas share the last one. */
const BLOCKS = 5
/** The whole stack, and the least a block needs to be tapped (px). */
const STACK_H = 620
const BLOCK_MIN = 52
const BLOCK_CLASS = [
  "bg-stack-1 text-stack-1-foreground",
  "bg-stack-2 text-stack-2-foreground",
  "bg-stack-3 text-stack-3-foreground",
  "bg-stack-4 text-stack-4-foreground",
  "bg-stack-5 text-stack-5-foreground",
]

/**
 * Your money as one stack: each block is as high as its share. The opened block (at first the biggest) is orange;
 * the plus or minus on every block says whether it is open. A tap unfolds what is inside, down to the Produktgruppe. `notes` adds a line to a block, by group id.
 */
export function BudgetStack({ nodes, perMio, notes = {} }: { nodes: BudgetNode[]; perMio: number; notes?: Record<string, string> }) {
  const { m, t } = useApp()
  const f = useFmt()
  const [open, setOpen] = React.useState<string | null>(null)
  const total = nodes.reduce((s, n) => s + n.net, 0) || 1
  const top = nodes.slice(0, BLOCKS)
  const rest = nodes.slice(BLOCKS)
  const restNet = rest.reduce((s, n) => s + n.net, 0)
  const blocks = [
    ...top.map((n) => ({ id: n.id, name: t(n.name), net: n.net, node: n as BudgetNode | null })),
    ...(rest.length ? [{ id: "rest", name: m.moreAreas(rest.length), net: restNet, node: null }] : []),
  ]
  const lit = open ?? blocks[0]?.id
  // The lit block is orange; the others keep dark to light, so neighbours always differ.
  let shade = 0

  return (
    <ul className="-mx-5">
      {blocks.map((b) => {
        const on = b.id === lit
        const Mark = open === b.id ? Minus : Plus
        const cls = on ? "bg-primary text-primary-foreground" : BLOCK_CLASS[Math.min(shade++, BLOCK_CLASS.length - 1)]!
        return (
          <li key={b.id}>
            <Collapsible open={open === b.id} onOpenChange={(o) => setOpen(o ? b.id : null)}>
              <CollapsibleTrigger
                style={{ minHeight: Math.max(BLOCK_MIN, Math.round((b.net / total) * STACK_H)) }}
                className={`flex w-full items-start justify-between gap-4 px-5 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-current focus-visible:ring-inset ${cls}`}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="text-[17px] leading-snug font-medium hyphens-auto">{b.name}</span>
                  {notes[b.id] ? <span className="mt-0.5 text-[15px] leading-snug">{notes[b.id]}</span> : null}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="font-heading text-[1.7rem] leading-none font-semibold tabular-nums">{f.eur(b.net * perMio)}</span>
                  <Mark aria-hidden className="size-5" strokeWidth={2.25} />
                </span>
              </CollapsibleTrigger>
              <CollapsibleContent className="border-b bg-card px-5 py-3">
                <p className="pb-1 text-[15px] text-muted-foreground">
                  {m.cityTotal(f.mio(b.net))}
                  {b.node && b.node.income >= 0.5 ? ` · ${m.hhCalc(f.mio(b.node.costs), f.mio(b.node.income), f.mio(b.node.net))}` : ""}
                </p>
                {open === b.id ? <BudgetTree nodes={b.node ? (b.node.children ?? []) : rest} perMio={perMio} /> : null}
              </CollapsibleContent>
            </Collapsible>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Net budget, one level at a time: tap a row to open the next level, down to the Produktgruppe.
 * `perMio` turns Mio. € into "your share" in € (Hamburg's part of your income tax / total net budget).
 */
export function BudgetTree({ nodes, perMio }: { nodes: BudgetNode[]; perMio: number }) {
  const max = nodes[0]?.net ?? 1
  return (
    <ul className="flex flex-col">
      {nodes.map((n) => (
        <BudgetRow key={n.id} node={n} max={max} perMio={perMio} />
      ))}
    </ul>
  )
}

function BudgetRow({ node, max, perMio }: { node: BudgetNode; max: number; perMio: number }) {
  const { m, t } = useApp()
  const f = useFmt()
  const [open, setOpen] = React.useState(false)
  const name = t(node.name)

  return (
    <li className="border-b last:border-b-0">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
          <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span className="leading-snug hyphens-auto">{name}</span>
            <Progress value={Math.max(1, (node.net / max) * 100)} aria-label={name} className="h-1 rounded-none bg-border [&>*]:bg-foreground" />
          </span>
          <span className="flex shrink-0 flex-col items-end tabular-nums">
            <span className="font-heading text-xl leading-none font-semibold">{f.eur(node.net * perMio)}</span>
            <span className="text-sm text-muted-foreground">{f.mio(node.net)}</span>
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="pb-2 pl-6">
          {node.income >= 0.5 ? (
            <p className="mb-1 text-sm text-muted-foreground">{m.hhCalc(f.mio(node.costs), f.mio(node.income), f.mio(node.net))}</p>
          ) : !node.children ? (
            <p className="mb-1 text-sm text-muted-foreground">{m.hhAllTax}</p>
          ) : null}
          {open && node.children ? <BudgetTree nodes={node.children} perMio={perMio} /> : null}
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

/** Groups that bring in more than they cost (fines, court fees…): listed apart, not part of anyone's share. */
export function BudgetSurplus({ items }: { items: SurplusItem[] }) {
  const { m, t } = useApp()
  const f = useFmt()
  const [open, setOpen] = React.useState(false)
  if (!items.length) return null
  const sum = items.reduce((s, x) => s + x.income - x.costs, 0)

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-y">
      <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-2 py-2.5 text-left">
        <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-semibold">{m.hhSurplus}</span>
          <span className="text-sm text-muted-foreground">{m.hhSurplusSub(items.length)}</span>
        </span>
        <span className="font-heading text-xl font-semibold tabular-nums">+{f.mio(sum)}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col pb-2">
          {items.map((x) => (
            <li key={`${x.name}-${x.costs}`} className="flex items-start justify-between gap-3 border-t py-2 text-[15px]">
              <span className="min-w-0">
                {x.name}
                <span className="block text-sm text-muted-foreground">
                  {t(x.area)} · {m.hhCostsIncome(f.mio(x.costs), f.mio(x.income))}
                </span>
              </span>
              <span className="shrink-0 tabular-nums">+{f.mio(x.income - x.costs)}</span>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  )
}
