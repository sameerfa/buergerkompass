"use client"

import * as React from "react"
import { ChevronRight } from "lucide-react"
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
        <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-2 py-2.5 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
          <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-sm leading-snug">{name}</span>
            <Progress value={Math.max(1, (node.net / max) * 100)} aria-label={name} className="h-1" />
          </span>
          <span className="flex shrink-0 flex-col items-end text-sm tabular-nums">
            <span className="font-semibold">{f.mio(node.net)}</span>
            <span className="text-xs text-muted-foreground">{f.eur(node.net * perMio)}</span>
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="pb-2 pl-6">
          {node.income >= 0.5 ? (
            <p className="mb-1 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{m.hhCalc(f.mio(node.costs), f.mio(node.income), f.mio(node.net))}</p>
          ) : !node.children ? (
            <p className="mb-1 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{m.hhAllTax}</p>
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
    <Collapsible open={open} onOpenChange={setOpen} className="rounded-xl border px-3">
      <CollapsibleTrigger className="flex min-h-11 w-full items-center gap-2 py-2.5 text-left">
        <ChevronRight aria-hidden className={`size-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-90" : ""}`} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-sm font-semibold">{m.hhSurplus}</span>
          <span className="text-xs text-muted-foreground">{m.hhSurplusSub(items.length)}</span>
        </span>
        <span className="text-sm font-semibold tabular-nums">+{f.mio(sum)}</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="flex flex-col pb-2">
          {items.map((x) => (
            <li key={`${x.name}-${x.costs}`} className="flex items-start justify-between gap-3 border-t py-2 text-sm">
              <span className="min-w-0">
                {x.name}
                <span className="block text-xs text-muted-foreground">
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
