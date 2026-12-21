"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { isDistrictOnly } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@workspace/ui/components/card"
import { LanguageSwitch } from "@/components/language-switch"
import { ThemeSwitch } from "@/components/theme-switch"
import { useApp } from "@/components/providers"
import { ContactCard } from "@/components/feedback"
import { ScreenHeader } from "@/components/screen-state"
import { Followed } from "@/components/followed"

export function ProfilScreen() {
  const { area, m, lang, setArea } = useApp()
  const router = useRouter()
  const a = area!
  const districtOnly = isDistrictOnly(a)

  const places: [string, string | null][] = [
    [m.bu, a.wkBu && `${m.wk} ${a.wkBu}`],
    [m.bt, a.wkBt && `${m.wk} ${a.wkBt}`],
    [m.bv, a.wkBv && `${m.wk} ${a.wkBv}`],
    [m.police, a.pk && `PK ${a.pk}`],
    [m.school, a.school],
    [m.taxOffice, a.finanzamt],
  ]

  return (
    <div className="flex flex-col gap-4">
      <ScreenHeader title={m.profileTitle} sub={m.profileSub} />

      <Followed />

      <Card>
        <CardHeader>
          <CardDescription>
            {districtOnly ? m.districtLabel : m.addressLabel}
          </CardDescription>
          <CardTitle>{a.label}</CardTitle>
          {districtOnly ? null : (
            <CardDescription>
              {[a.postcode, a.stadtteil, a.bezirk].filter(Boolean).join(" · ")}
            </CardDescription>
          )}
          <CardAction>
            <Button
              variant="outline"
              className="min-h-11"
              onClick={() => {
                setArea(null)
                router.replace("/start")
              }}
            >
              {m.change}
            </Button>
          </CardAction>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.placeTitle}</CardTitle>
        </CardHeader>
        <CardContent>
          {districtOnly ? (
            <p className="text-sm text-muted-foreground">{m.districtPlaces}</p>
          ) : (
            <dl className="grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              {places.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="font-semibold">{v || "–"}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.language}</CardTitle>
          <CardAction>
            <LanguageSwitch lang={lang} label={m.language} />
          </CardAction>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{m.appearance}</CardTitle>
        </CardHeader>
        <CardContent>
          <ThemeSwitch labels={m.theme} />
        </CardContent>
      </Card>

      <ContactCard />

      <div className="flex gap-5">
        <Button asChild variant="link" className="min-h-11 px-0 underline">
          <Link href="/impressum">{m.impressum}</Link>
        </Button>
        <Button asChild variant="link" className="min-h-11 px-0 underline">
          <Link href="/datenschutz">{m.privacy}</Link>
        </Button>
      </div>
    </div>
  )
}
