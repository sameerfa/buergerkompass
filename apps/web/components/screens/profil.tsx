"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"

import { isDistrictOnly } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { LanguageSwitch } from "@/components/language-switch"
import { ThemeSwitch } from "@/components/theme-switch"
import { useApp } from "@/components/providers"
import { ContactCard } from "@/components/feedback"
import { InstallSection } from "@/components/install"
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
    <div className="flex flex-col gap-9">
      <ScreenHeader title={a.label} sub={districtOnly ? m.districtLabel : [a.postcode, a.stadtteil, a.bezirk].filter(Boolean).join(" · ")}>
        <Button
          variant="outline"
          className="mt-4 min-h-11"
          onClick={() => {
            setArea(null)
            router.replace("/start")
          }}
        >
          {m.change}
        </Button>
      </ScreenHeader>

      <Followed />

      <section className="flex flex-col gap-3">
        <h2 className="text-[1.65rem]">{m.placeTitle}</h2>
        {districtOnly ? (
          <p className="text-muted-foreground">{m.districtPlaces}</p>
        ) : (
          <dl className="divide-y border-y">
            {places.map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-4 py-2.5">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="text-right font-semibold">{v || "–"}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[1.65rem]">{m.language}</h2>
        <LanguageSwitch lang={lang} label={m.language} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-[1.65rem]">{m.appearance}</h2>
        <ThemeSwitch labels={m.theme} />
      </section>

      <InstallSection />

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
