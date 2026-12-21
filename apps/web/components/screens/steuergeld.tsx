"use client"

import * as React from "react"
import { ChevronDown, FileText } from "lucide-react"
import type { ListItem, Localized } from "@workspace/shared-kernel"
import { buildBudgetTree, CALC_ROUGH, estimate, HH2027_SOURCE, parseSalary } from "@workspace/budget"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { Input } from "@workspace/ui/components/input"
import { BudgetStack, BudgetSurplus } from "@/components/budget-tree"
import { InAppLink } from "@/components/in-app-link"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenHeader, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = {
  district: { year: number; count: number; sum: number; sumLabel: Localized } | null
  topGrants: { year: number; items: ListItem[] } | null
  local: ListItem[]
  stand: string | null
}

const SALARY_KEY = "bk.salary"
/** "Zuschüsse bei dir": at most this many rows, of which at most NEAR_MAX found by name. */
const GRANTS_MAX = 5
const NEAR_MAX = 3

export function SteuergeldScreen() {
  const { area, m, t, lang } = useApp()
  const a = area!
  const [raw, setRaw] = React.useState("45.000")
  React.useEffect(() => {
    const saved = localStorage.getItem(SALARY_KEY)
    if (saved) setRaw(saved)
  }, [])
  const gross = parseSalary(raw)
  const e = estimate(gross)
  const fmt = (n: number) =>
    new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(n)
  // Net budget 2027 (draft): what taxes pay after fees and refunds. Your share per Mio. € of it.
  const budget = React.useMemo(() => buildBudgetTree(), [])
  const perMio = budget.totalNet > 0 ? e.hamburg / budget.totalNet : 0
  const school = budget.groups.find((g) => g.id === "schule")
  const { data } = useScreen<Data>(`/api/screens/steuergeld?${areaQuery(a)}`)
  const topGrants = data?.topGrants ?? null
  const nearRows = (data?.local ?? []).slice(0, NEAR_MAX).map((i) => ({ ...i, view: { ...i.view, badges: ["near" as const, ...(i.view.badges ?? [])] } }))
  const nearIds = new Set(nearRows.map((i) => i.id))
  const topRows = (topGrants?.items ?? []).filter((i) => !nearIds.has(i.id)).slice(0, Math.max(0, GRANTS_MAX - nearRows.length))
  const grantRows = [...nearRows, ...topRows]

  return (
    <div className="flex flex-col gap-9">
      <div>
        <ScreenHeader title={m.taxHero(fmt(e.hamburg))}>
          {/* The salary sits in the sentence it belongs to; everything below follows it. */}
          <div className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[17px]">
            <label htmlFor="salary">
              {m.taxFrom}
              <span className="sr-only"> ({m.salaryLabel})</span>
            </label>
            <span className="whitespace-nowrap">
            <Input
              id="salary"
              inputMode="decimal"
              value={raw}
              style={{ width: `${Math.max(3, raw.length) + 0.5}ch` }}
              onChange={(ev) => {
                setRaw(ev.target.value)
                try {
                  localStorage.setItem(SALARY_KEY, ev.target.value)
                } catch {
                  // ignore
                }
              }}
              className="inline-block h-11 max-w-40 border-0 border-b-2 border-foreground bg-transparent px-0 text-right font-heading text-2xl font-semibold tabular-nums md:text-2xl dark:bg-transparent"
            />
              <span className="pl-1.5 font-heading text-2xl font-semibold">€</span>
            </span>
            <span>{m.taxGross}</span>
          </div>
          <p className="mt-2 pb-5 text-[15px] text-muted-foreground">
            {m.monthLine(fmt(e.perMonth), fmt(e.tax))}. {m.salaryPrivate}
          </p>
        </ScreenHeader>
        <BudgetStack nodes={budget.groups} perMio={perMio} notes={school && a.school ? { [school.id]: m.schoolExample(a.school) } : undefined} />
      </div>

      <Section title={m.byArea} sub={m.hhSub} hint={m.hhHint}>
        <BudgetSurplus items={budget.surplus} />
        <p className="text-[15px]">
          <span className="font-semibold">{m.caveat}</span> {m.budgetNote}
        </p>
        <p className="text-sm text-muted-foreground">
          {m.hhNote}{" "}
          {t(HH2027_SOURCE.label)}{" "}
          <InAppLink href={HH2027_SOURCE.url} label={t(HH2027_SOURCE.label)} className="underline">
            {m.srcLink}
          </InAppLink>
        </p>
      </Section>

      <Collapsible className="border-y">
        <CollapsibleTrigger className="flex min-h-12 w-full items-center justify-between text-left font-semibold">
          {m.calcTitle}
          <ChevronDown aria-hidden className="size-4" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-3 pb-4 text-[15px]">
          <dl className="divide-y">
            {[
              [m.calcSteps.social, `− ${fmt(e.social)}`],
              [m.calcSteps.lump, "− 1.266 €"],
              [m.calcSteps.zve, fmt(e.zvE)],
              [m.calcSteps.tax, fmt(e.tax)],
              [m.calcSteps.hh, fmt(e.hamburg)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="font-semibold tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <div>
            <h3 className="mb-1 font-semibold">{m.calcRoughTitle}</h3>
            <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
              {CALC_ROUGH.map((r) => (
                <li key={r.de}>{t(r)}</li>
              ))}
            </ul>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* One list instead of two: grants naming your Stadtteil or street first (marked), then the
          biggest of your Bezirksamt, no duplicates, 5 at most. Never empty when the district has grants. */}
      {data?.district || grantRows.length ? (
        <Section title={m.inDistrict} hint={m.grantsWhat}>
          {data?.district ? (
            <p>{m.districtLine(a.bezirk, data.district.year, data.district.count, t(data.district.sumLabel))}</p>
          ) : null}
          {nearRows.length ? <ListRows items={nearRows} /> : null}
          {topRows.length ? (
            <>
              {nearRows.length && topGrants ? <p className="pt-2 font-semibold">{m.grantsTop(topGrants.year)}</p> : null}
              <ListRows items={topRows} />
            </>
          ) : null}
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            {m.grantsSrc}
            <InAppLink href="https://suche.transparenz.hamburg.de/dataset/zuwendungsvorgaenge-2025" label={m.grantsSrc} aria-label={m.srcLink}>
              <FileText aria-hidden className="size-3" />
            </InAppLink>
          </p>
          {data ? <Stand iso={data.stand} /> : null}
        </Section>
      ) : null}
    </div>
  )
}
