"use client"

import * as React from "react"
import { ChevronDown, ExternalLink } from "lucide-react"
import type { ListItem, Localized } from "@workspace/shared-kernel"
import { buildBudgetTree, CALC_ROUGH, estimate, HH2027_SOURCE, parseSalary } from "@workspace/budget"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { Input } from "@workspace/ui/components/input"
import { GuessCard, type Guess } from "@/components/guess-card"
import { BudgetSurplus, BudgetTree } from "@/components/budget-tree"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenHeader, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = {
  district: { year: number; count: number; sum: number; sumLabel: Localized } | null
  topGrants: { year: number; items: ListItem[] } | null
  local: ListItem[]
  guess: Guess | null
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
    <div className="flex flex-col gap-5">
      <ScreenHeader title={m.taxTitle} />

      <div className="flex flex-col gap-2">
        <label htmlFor="salary" className="text-sm font-medium">
          {m.salaryLabel}
        </label>
        <Input
          id="salary"
          inputMode="decimal"
          value={raw}
          onChange={(ev) => {
            setRaw(ev.target.value)
            try {
              localStorage.setItem(SALARY_KEY, ev.target.value)
            } catch {
              // ignore
            }
          }}
          className="h-11 text-base"
        />
        <p className="text-xs text-muted-foreground">{m.salaryPrivate}</p>
      </div>

      <Card className="gap-2 py-4">
        <CardHeader className="px-4">
          <CardDescription>{m.staysIn}</CardDescription>
          <CardTitle className="text-3xl">
            {fmt(e.hamburg)} <span className="text-base font-normal text-muted-foreground">{m.perYear}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="px-4 text-sm text-muted-foreground">{m.monthLine(fmt(e.perMonth), fmt(e.tax))}</CardContent>
      </Card>

      <Section title={m.byArea} sub={m.hhSub} hint={m.hhHint}>
        <BudgetTree nodes={budget.groups} perMio={perMio} />
        <BudgetSurplus items={budget.surplus} />
        <p className="text-xs text-muted-foreground">
          {m.hhNote}{" "}
          {t(HH2027_SOURCE.label)}{" "}
          <a href={HH2027_SOURCE.url} target="_blank" rel="noreferrer" className="underline">
            {m.srcLink}
          </a>
        </p>
      </Section>

      <Collapsible className="rounded-xl border">
        <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between px-4 text-left text-sm font-semibold">
          {m.calcTitle}
          <ChevronDown aria-hidden className="size-4" />
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-3 px-4 pb-4 text-sm">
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

      <p className="text-sm">{m.budgetNote}</p>
      {school ? <p className="text-sm">{m.schoolEnd(fmt(school.net * perMio), a.school)}</p> : null}
      <p className="text-sm font-semibold">{m.caveat}</p>

      {/* One list instead of two: grants naming your Stadtteil or street first (marked), then the
          biggest of your Bezirksamt, no duplicates, 5 at most. Never empty when the district has grants. */}
      {data?.district || grantRows.length ? (
        <Section title={m.inDistrict} hint={m.grantsWhat}>
          {data?.district ? (
            <Card className="py-4">
              <CardContent className="px-4 text-sm">
                {m.districtLine(a.bezirk, data.district.year, data.district.count, t(data.district.sumLabel))}
              </CardContent>
            </Card>
          ) : null}
          {nearRows.length ? <ListRows items={nearRows} /> : null}
          {topRows.length ? (
            <>
              {nearRows.length && topGrants ? <p className="pt-1 text-xs text-muted-foreground">{m.grantsTop(topGrants.year)}</p> : null}
              <ListRows items={topRows} />
            </>
          ) : null}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {m.grantsSrc}
            <a href="https://suche.transparenz.hamburg.de/dataset/zuwendungsvorgaenge-2025" target="_blank" rel="noreferrer" aria-label={m.srcLink}>
              <ExternalLink aria-hidden className="size-3" />
            </a>
          </p>
          {data ? <Stand iso={data.stand} /> : null}
        </Section>
      ) : null}

      {/* A real grant from your Bezirksamt, once a week: makes the sums above tangible. */}
      {data?.guess ? <GuessCard key={data.guess.week} guess={data.guess} /> : null}
    </div>
  )
}
