"use client"

import Link from "next/link"
import { ChevronDown, CircleUser, MapPin } from "lucide-react"

import { useApp } from "@/components/providers"

/** Top bar (design E): your area on the left (tap to change it in Profil), Profil on the right. */
export function AppHeader() {
  const { area, m } = useApp()
  const place = area ? (area.stadtteil ?? area.bezirk) : null

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-background px-4 pt-3 pb-1">
      {place ? (
        <Link
          href="/profil"
          aria-label={m.placeAria(place)}
          className="flex h-11 min-w-0 items-center gap-1.5 rounded-full bg-secondary px-3.5 text-sm font-medium"
        >
          <MapPin aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{place}</span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0" />
        </Link>
      ) : (
        <span className="font-heading text-lg font-semibold">{m.appName}</span>
      )}
      <Link href="/profil" aria-label={m.profile} className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary">
        <CircleUser aria-hidden className="size-5" />
      </Link>
    </header>
  )
}
