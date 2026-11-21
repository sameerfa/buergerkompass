"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { useApp } from "@/components/providers"
import { ScreenSkeleton } from "@/components/screen-state"

/** Screens need an area; without one, onboarding first. */
export function AreaGate({ children }: { children: React.ReactNode }) {
  const { area, areaReady } = useApp()
  const router = useRouter()

  React.useEffect(() => {
    if (areaReady && !area) router.replace("/start")
  }, [area, areaReady, router])

  if (!areaReady || !area) return <ScreenSkeleton />
  return <>{children}</>
}
