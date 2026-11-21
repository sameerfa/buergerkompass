"use client"

import * as React from "react"
import type { AreaInfo, DetailView, Lang, Localized } from "@workspace/shared-kernel"

import { DetailSheet } from "@/components/detail-sheet"
import { messagesFor, type Messages } from "@/lib/messages"

const AREA_KEY = "bk.area.v1"

type Ctx = {
  lang: Lang
  m: Messages
  t: (l: Localized | undefined | null) => string
  area: AreaInfo | null
  areaReady: boolean
  setArea: (a: AreaInfo | null) => void
  openSheet: (v: DetailView) => void
}

const AppContext = React.createContext<Ctx | null>(null)

function readArea(): AreaInfo | null {
  try {
    const raw = window.localStorage.getItem(AREA_KEY)
    return raw ? (JSON.parse(raw) as AreaInfo) : null
  } catch {
    return null
  }
}

export function AppProviders({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  const [area, setAreaState] = React.useState<AreaInfo | null>(null)
  const [areaReady, setAreaReady] = React.useState(false)
  const [sheet, setSheet] = React.useState<DetailView | null>(null)

  React.useEffect(() => {
    setAreaState(readArea())
    setAreaReady(true)
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {})
    }
  }, [])

  const setArea = React.useCallback((a: AreaInfo | null) => {
    try {
      if (a) window.localStorage.setItem(AREA_KEY, JSON.stringify(a))
      else window.localStorage.removeItem(AREA_KEY)
    } catch {
      // private mode: keep it in memory for this visit
    }
    setAreaState(a)
  }, [])

  const value = React.useMemo<Ctx>(() => {
    const m = messagesFor(lang)
    return {
      lang,
      m,
      t: (l) => (l ? l[lang] : ""),
      area,
      areaReady,
      setArea,
      openSheet: setSheet,
    }
  }, [lang, area, areaReady, setArea])

  return (
    <AppContext.Provider value={value}>
      {children}
      <DetailSheet view={sheet} onClose={() => setSheet(null)} />
    </AppContext.Provider>
  )
}

export function useApp(): Ctx {
  const ctx = React.useContext(AppContext)
  if (!ctx) throw new Error("useApp outside AppProviders")
  return ctx
}
