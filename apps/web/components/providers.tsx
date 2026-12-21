"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import type { AreaInfo, DetailView, Lang, Localized, Ref } from "@workspace/shared-kernel"

import { DetailSheet, type Doc } from "@/components/detail-sheet"
import { messagesFor, type Messages } from "@/lib/messages"
import type { Opened } from "@/lib/deep-link"
import { leaveUrl, sheetInUrl, takeOpenedFromUrl } from "@/lib/track"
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
  /** A source on its own (a followed matter's newest paper, a quiz question's source), read inside the sheet. */
  openSource: (ref: Ref, title?: string) => void
  /** Any other link (a meeting page, a programme, a budget PDF), read inside the sheet. */
  openLink: (url: string, title?: string) => void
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
  // A source opened on its own (a followed matter's paper, a quiz source), without a sheet behind it.
  const [doc, setDoc] = React.useState<Doc | null>(null)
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
      setDoc(null)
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
  const openSource = React.useCallback((ref: Ref, title?: string) => {
    shown.current = null
    setSheet(null)
    setDoc({ ref, title: title ?? null })
  }, [])
  const openLink = React.useCallback((url: string, title?: string) => {
    shown.current = null
    setSheet(null)
    setDoc({ url, title: title ?? null })
  }, [])

  // A reloaded or shared link (?blatt=… / ?quelle=…) reopens what it names, once there is an area (see below).
  const [pending, setPending] = React.useState<Opened | null>(null)
  const pathname = usePathname()

  // Back (button, gesture) closes the sheet: it has its own history entry (?blatt= / ?quelle=, lib/track.ts).
  React.useEffect(() => {
    setPending(takeOpenedFromUrl())
    const onPop = () => {
      if (sheetInUrl()) return
      closeSheet()
      setDoc(null)
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [closeSheet])

  // Reopen it. Without an area the visitor goes through onboarding first; the link waits and opens right after.
  // The sheet shows "Lade …" until the item is found: in the visitor's Bezirk, else in all of Hamburg (a link
  // shared from another Bezirk). Not on the Projekte list at all (a survey, a grant): its source opens instead.
  React.useEffect(() => {
    if (!pending || !areaReady || !area || pathname === "/start") return
    setPending(null)
    if (pending.url) return openLink(pending.url)
    const ref = pending.ref!
    if (pending.kind === "quelle") return openSource(ref)
    const placeholder: DetailView = { ref, kind: { de: "", en: "" }, title: messagesFor(lang).loading, facts: [], sources: [], partial: "bezirk" }
    shown.current = placeholder
    setDoc(null)
    setSheet(placeholder)
    setSheetFailed(false)
    void (async () => {
      for (const scope of ["bezirk", "city"] as const) {
        try {
          const res = await fetch(`/api/screens/projekte/item?${areaQuery(area, { scope, domain: ref.domain, id: ref.id })}`)
          if (!res.ok) continue
          const full = (await res.json()) as DetailView
          if (shown.current !== placeholder) return
          shown.current = full
          setSheet(full)
          return
        } catch {
          // offline or a server error: try the next scope, then the source
        }
      }
      if (shown.current === placeholder) openSource(ref)
    })()
  }, [pending, areaReady, area, pathname, lang, openLink, openSource])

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
      openSource,
      openLink,
    }
  }, [lang, area, areaReady, setArea, openSheet, openSource, openLink])

  return (
    <AppContext.Provider value={value}>
      {children}
      <DetailSheet
        view={sheet}
        doc={doc}
        failed={sheetFailed}
        onClose={() => {
          closeSheet()
          setDoc(null)
          leaveUrl()
        }}
      />
    </AppContext.Provider>
  )
}

export function useApp(): Ctx {
  const ctx = React.useContext(AppContext)
  if (!ctx) throw new Error("useApp outside AppProviders")
  return ctx
}
