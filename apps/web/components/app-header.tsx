"use client"

import Link from "next/link"
import { CircleUser } from "lucide-react"

import { useApp } from "@/components/providers"

/**
 * Only the way to Profil, top right, without a bar of its own. Screen titles leave room for it (pr-14).
 * It sits on the coloured field some screens open with (ScreenHeader's data-field), so it takes that field's text colour.
 */
export function AppHeader() {
  const { m } = useApp()
  return (
    <Link
      href="/profil"
      aria-label={m.profile}
      className="absolute top-4 right-3 z-30 flex size-11 items-center justify-center outline-none group-has-data-[field=asphalt]/screen:text-asphalt-foreground group-has-data-[field=orange]/screen:text-primary-foreground focus-visible:ring-[3px] focus-visible:ring-current"
    >
      <CircleUser aria-hidden className="size-6" strokeWidth={1.75} />
    </Link>
  )
}
