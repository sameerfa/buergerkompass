"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { X } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { useApp } from "@/components/providers"
import { TEXT_LINK } from "@/components/chip"
import { delayMs, installWay, mayAsk, type Closed, type InstallWay } from "@/lib/install"
import { readJson } from "@/lib/use-since"
import type { Visit } from "@/lib/visit"

type PromptEvent = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> }
declare global {
  interface Window {
    __bkInstall?: PromptEvent | null
  }
}

const CLOSED_KEY = "bk.installClosed"
const READY = "bk:install"

/**
 * The browser offers installing once, often before React has started, so a tiny inline script keeps the offer
 * (and stops the browser's own banner, which would sit on top of ours).
 */
export function InstallCatcher() {
  const js = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__bkInstall=e;dispatchEvent(new Event("${READY}"))});addEventListener("appinstalled",function(){window.__bkInstall=null;dispatchEvent(new Event("${READY}"))})`
  return <script dangerouslySetInnerHTML={{ __html: js }} />
}

function currentWay(): InstallWay {
  const nav = window.navigator as Navigator & { standalone?: boolean }
  return installWay({
    standalone: window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true,
    hasPrompt: Boolean(window.__bkInstall),
    userAgent: nav.userAgent,
    touchPoints: nav.maxTouchPoints,
  })
}

const subscribe = (cb: () => void) => {
  window.addEventListener(READY, cb)
  return () => window.removeEventListener(READY, cb)
}
const useInstallWay = () => React.useSyncExternalStore(subscribe, currentWay, () => null)

/** Opens the browser's own install dialog. An offer works only once; the browser sends a new one if it still applies. */
async function install(): Promise<boolean> {
  const e = window.__bkInstall
  if (!e) return false
  await e.prompt()
  const { outcome } = await e.userChoice
  window.__bkInstall = null
  window.dispatchEvent(new Event(READY))
  return outcome === "accepted"
}

function IosSteps() {
  const { m } = useApp()
  return (
    <ol className="list-decimal space-y-1 pl-5">
      {m.installSteps.map((s) => (
        <li key={s}>{s}</li>
      ))}
    </ol>
  )
}

/** Above the tab bar: "add the app to your phone". Never covers a sheet, can be closed, and remembers that. */
export function InstallBar() {
  const { m, area } = useApp()
  const way = useInstallWay()
  const onProfile = usePathname().startsWith("/profil")
  const [due, setDue] = React.useState(false)
  const [steps, setSteps] = React.useState(false)

  React.useEffect(() => {
    if (!mayAsk(readJson<Closed>(CLOSED_KEY), Date.now())) return
    const id = setTimeout(() => setDue(true), delayMs(readJson<Visit>("bk.visit")?.count ?? 1))
    return () => clearTimeout(id)
  }, [])

  const close = () => {
    setDue(false)
    try {
      const before = readJson<Closed>(CLOSED_KEY)
      localStorage.setItem(CLOSED_KEY, JSON.stringify({ times: (before?.times ?? 0) + 1, at: Date.now() } satisfies Closed))
    } catch {
      // private mode: closed for this visit
    }
  }

  // Profil has its own entry for it, see InstallSection.
  if (!due || !way || !area || onProfile) return null
  return (
    <>
      {/* Keeps the end of the page reachable while the bar is there. */}
      <div aria-hidden className={steps ? "h-64" : "h-32"} />
      <section
        aria-label={m.installTitle}
        className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md animate-in border-t border-asphalt-line bg-asphalt px-5 py-4 text-asphalt-foreground slide-in-from-bottom-8 fade-in motion-reduce:animate-none"
      >
        <button type="button" aria-label={m.sheetClose} onClick={close} className="absolute top-1.5 right-2 flex size-11 items-center justify-center outline-none focus-visible:ring-[3px] focus-visible:ring-current">
          <X aria-hidden className="size-5" />
        </button>
        <h2 className="pr-10 text-[1.65rem]">{m.installTitle}</h2>
        {steps ? (
          <div className="mt-2 flex flex-col gap-2">
            <IosSteps />
            <p className="text-sm text-asphalt-muted">{m.installIosNote}</p>
          </div>
        ) : (
          <div className="mt-1 flex items-center justify-between gap-4">
            <p className="text-[15px] leading-snug text-asphalt-muted">{m.installText}</p>
            <Button className="min-h-11 shrink-0 font-semibold" onClick={() => (way === "ios" ? setSteps(true) : void install().then((ok) => (ok ? setDue(false) : close())))}>
              {way === "ios" ? m.installHow : m.installGo}
            </Button>
          </div>
        )}
      </section>
    </>
  )
}

/** Profil: the same offer without asking, for anyone who closed the bar. Hidden where installing isn't possible. */
export function InstallSection() {
  const { m } = useApp()
  const way = useInstallWay()
  if (!way) return null
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-[1.65rem]">{m.installTitle}</h2>
      {way === "ios" ? (
        <>
          <IosSteps />
          <p className="text-sm text-muted-foreground">{m.installIosNote}</p>
        </>
      ) : (
        <>
          <p className="text-muted-foreground">{m.installText}</p>
          <button type="button" className={TEXT_LINK} onClick={() => void install()}>
            {m.installGo}
          </button>
        </>
      )}
    </section>
  )
}
