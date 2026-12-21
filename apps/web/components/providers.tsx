"use client"

import * as React from "react"
import type { AreaInfo, DetailView, Lang, Localized } from "@workspace/shared-kernel"

import { DetailSheet } from "@/components/detail-sheet"
import { messagesFor, type Messages } from "@/lib/messages"
import { areaQuery } from "@/lib/use-screen"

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
  const [sheetFailed, setSheetFailed] = React.useState(false)
  // The view the sheet shows now, so a late answer for a sheet already closed or replaced is dropped.
  const shown = React.useRef<DetailView | null>(null)

  const closeSheet = React.useCallback(() => {
    shown.current = null
    setSheet(null)
  }, [])

  // A slim card (home overview) opens at once with what it has; the full view follows from the list it came from.
  const openSheet = React.useCallback(
    (v: DetailView) => {
      shown.current = v
      setSheet(v)
      setSheetFailed(false)
      if (!v.partial || !area) return
      const q = areaQuery(area, { scope: v.partial, domain: v.ref.domain, id: v.ref.id })
      fetch(`/api/screens/projekte/item?${q}`)
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status))
          const full = (await res.json()) as DetailView
          if (shown.current !== v) return
          shown.current = full
          setSheet(full)
        })
        .catch(() => {
          if (shown.current === v) setSheetFailed(true)
        })
    },
    [area]
  )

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
      openSheet,
    }
  }, [lang, area, areaReady, setArea, openSheet])

  return (
    <AppContext.Provider value={value}>
      {children}
      <DetailSheet view={sheet} failed={sheetFailed} onClose={closeSheet} />
    </AppContext.Provider>
  )
}

export function useApp(): Ctx {
  const ctx = React.useContext(AppContext)
  if (!ctx) throw new Error("useApp outside AppProviders")
  return ctx
}
