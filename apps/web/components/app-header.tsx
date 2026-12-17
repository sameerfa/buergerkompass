"use client"

import Link from "next/link"
import { CircleUser } from "lucide-react"

import { useApp } from "@/components/providers"

/**
 * Only the way to Profil, top right, without a bar of its own: the place is entered once and needs no
 * reminder on every screen (feedback 17.12.2026), so the screen titles move up and more fits on the phone.
 * Screen titles leave room for it on the right (pr-14).
 */
export function AppHeader() {
  const { m } = useApp()
  return (
    <Link
      href="/profil"
      aria-label={m.profile}
      className="absolute top-3 right-4 z-30 flex size-11 items-center justify-center rounded-full bg-secondary"
    >
      <CircleUser aria-hidden className="size-5" />
    </Link>
  )
}
