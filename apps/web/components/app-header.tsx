"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { CircleUser } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"
import { useApp } from "@/components/providers"

/**
 * Only the way to Profil, top right, without a bar of its own. Screen titles leave room for it (pr-14).
 * It sits on the coloured field some screens open with, so it takes that field's text colour.
 */
export function AppHeader() {
  const { m } = useApp()
  const screen = usePathname().split("/")[1]
  return (
    <Link
      href="/profil"
      aria-label={m.profile}
      className={cn(
        "absolute top-4 right-3 z-30 flex size-11 items-center justify-center outline-none focus-visible:ring-[3px] focus-visible:ring-current",
        screen === "projekte" && "text-asphalt-foreground",
        screen === "mitreden" && "text-primary-foreground"
      )}
    >
      <CircleUser aria-hidden className="size-6" strokeWidth={1.75} />
    </Link>
  )
}
