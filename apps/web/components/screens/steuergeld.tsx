"use client"

import * as React from "react"
import { ChevronDown, ExternalLink } from "lucide-react"
import { TOPIC_LABEL, type ListItem, type Localized, type TopicKey } from "@workspace/shared-kernel"
import { BUDGET_SOURCE, CALC_ROUGH, estimate, parseSalary } from "@workspace/budget"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/ui/components/collapsible"
import { Input } from "@workspace/ui/components/input"
import { Progress } from "@workspace/ui/components/progress"
import { GuessCard, type Guess } from "@/components/guess-card"
import { ListRows, Section } from "@/components/list-row"
import { useApp } from "@/components/providers"
import { ScreenHeader, Stand } from "@/components/screen-state"
import { areaQuery, useScreen } from "@/lib/use-screen"

type Data = {
  district: { year: number; count: number; sum: number; sumLabel: Localized } | null
  breakdown: { year: number; topics: { key: TopicKey | "other"; sum: number; count: number }[]; top: ListItem[] } | null
  local: ListItem[]
  guess: Guess | null
  stand: string | null
}

const SALARY_KEY = "bk.salary"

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
  const max = Math.max(...e.byArea.map((x) => x.amount), 1)
  const school = e.byArea.find((x) => x.key === "schule")
  const { data } = useScreen<Data>(`/api/screens/steuergeld?${areaQuery(a)}`)
  const breakdown = data?.breakdown ?? null
  const topicMax = Math.max(...(breakdown?.topics.map((x) => x.sum) ?? []), 1)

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

      <Section title={m.byArea}>
        <ul className="flex flex-col gap-3">
          {e.byArea.map((x) => (
            <li key={x.key} className="flex flex-col gap-1">
              <div className="flex justify-between gap-3 text-sm">
                <span>{t(x.name)}</span>
                <span className="font-semibold tabular-nums">{fmt(x.amount)}</span>
              </div>
              <Progress value={(x.amount / max) * 100} aria-label={t(x.name)} />
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          {t(BUDGET_SOURCE.label)}{" "}
          <a href={BUDGET_SOURCE.url} target="_blank" rel="noreferrer" className="underline">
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
      {school ? <p className="text-sm">{m.schoolEnd(fmt(school.amount), a.school)}</p> : null}
      <p className="text-sm font-semibold">{m.caveat}</p>

      {data?.district ? (
        <Section title={m.inDistrict} hint={m.grantsWhat}>
          <Card className="py-4">
            <CardContent className="flex flex-col gap-2 px-4 text-sm">
              <p>{m.districtLine(a.bezirk, data.district.year, data.district.count, t(data.district.sumLabel))}</p>
              <p className="text-muted-foreground">{m.grantsOnly}</p>
            </CardContent>
          </Card>
          {breakdown && breakdown.topics.length ? (
            <div className="flex flex-col gap-3">
              <h3 className="text-sm font-semibold">{m.grantsByTopic}</h3>
              <ul className="flex flex-col gap-3">
                {breakdown.topics.map((x) => {
                  const label = x.key === "other" ? m.grantsOther : t(TOPIC_LABEL[x.key].long)
                  return (
                    <li key={x.key} className="flex flex-col gap-1">
                      <div className="flex justify-between gap-3 text-sm">
                        <span>
                          {label} <span className="text-muted-foreground">· {m.grantsCount(x.count)}</span>
                        </span>
                        <span className="font-semibold tabular-nums">{fmt(x.sum)}</span>
                      </div>
                      <Progress value={(x.sum / topicMax) * 100} aria-label={label} />
                    </li>
                  )
                })}
              </ul>
              <p className="text-xs text-muted-foreground">{m.topicAuto}</p>
            </div>
          ) : null}
          {breakdown && breakdown.top.length ? (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{m.grantsTop(breakdown.year)}</h3>
              <ListRows items={breakdown.top} />
            </div>
          ) : null}
        </Section>
      ) : null}

      {/* A real grant from your Bezirksamt, once a week: makes the sums above tangible. */}
      {data?.guess ? <GuessCard key={data.guess.week} guess={data.guess} /> : null}

      {data ? (
        <Section title={m.grantsNear} hint={m.grantsNearHint}>
          {data.local.length ? <ListRows items={data.local} /> : <p className="text-sm text-muted-foreground">{m.grantsNone}</p>}
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            {m.grantsSrc}
            <a href="https://suche.transparenz.hamburg.de/dataset/zuwendungsvorgaenge-2025" target="_blank" rel="noreferrer" aria-label={m.srcLink}>
              <ExternalLink aria-hidden className="size-3" />
            </a>
          </p>
          <Stand iso={data.stand} />
        </Section>
      ) : null}
    </div>
  )
}
