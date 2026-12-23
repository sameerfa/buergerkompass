"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronDown, Euro, House, Landmark, Loader2, MapPin, MessageCircle } from "lucide-react"
import { BEZIRKE, districtArea, type AreaInfo } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu"
import { LanguageSwitch } from "@/components/language-switch"
import { useApp } from "@/components/providers"
import { returnTo } from "@/lib/return-to"
import { streetHint } from "@/lib/street-hint"

type Street = { name: string; label: string | null }

export function Onboarding() {
  const { m, lang, setArea } = useApp()
  const router = useRouter()
  const [value, setValue] = React.useState("")
  const [streets, setStreets] = React.useState<Street[]>([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Sent here from a screen that needs an address: straight to the field, and back there afterwards.
  React.useEffect(() => {
    if (returnTo(window.location.search).asked) inputRef.current?.focus()
  }, [])
  const done = () => {
    const { path } = returnTo(window.location.search)
    // An open sheet is reopened from the address when the app loads, so that one needs a real load.
    if (path.includes("?")) window.location.replace(path)
    else router.replace(path)
  }

  // "Hellbrookstraße 5" → street "Hellbrookstraße", number "5". Suggestions follow the street part only,
  // so they stay visible (and don't refetch) while the house number is typed.
  const street = value.replace(/\s+\d.*$/, "").trim()
  const number = value.match(/\s(\d+\s*[a-zA-Z]?)\s*$/)?.[1]?.replace(/\s+/g, "") ?? ""

  React.useEffect(() => {
    if (street.length < 3) {
      setStreets([])
      return
    }
    const ctrl = new AbortController()
    const t = setTimeout(() => {
      fetch(`/api/address/suggest?q=${encodeURIComponent(street)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? r.json() : { streets: [] }))
        .then((d: { streets: Street[] }) => setStreets(d.streets))
        .catch(() => {})
    }, 200)
    return () => {
      clearTimeout(t)
      ctrl.abort()
    }
  }, [street])

  // Once a street is picked and a number typed, only that street is left to offer.
  const offered = number ? streets.filter((s) => s.name.toLowerCase() === street.toLowerCase()) : streets

  async function submit(address = value) {
    setError(null)
    if (!/\d/.test(address)) {
      setError(m.addrNeedNumber)
      return
    }
    setBusy(true)
    try {
      const res = await fetch("/api/address/resolve", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address }),
      })
      if (res.status === 422) return setError(m.addrNeedNumber)
      if (res.status === 404) return setError(m.addrNotFound)
      if (res.status === 503) return setError(m.addrServiceDown)
      if (!res.ok) return setError(m.loadError)
      const { area } = (await res.json()) as { area: AreaInfo }
      setArea(area)
      done()
    } catch {
      setError(m.loadError)
    } finally {
      setBusy(false)
    }
  }

  const gets = [
    { icon: House, text: m.get1 },
    { icon: MessageCircle, text: m.get2 },
    { icon: Euro, text: m.get3 },
    { icon: Landmark, text: m.get4 },
  ]

  return (
    <div className="flex flex-col gap-8">
      <div className="relative -mx-5 flex flex-col gap-6 overflow-hidden bg-asphalt px-5 pt-8 pb-7 text-asphalt-foreground">
        {/* The compass from the home screen, still without an address: same rings, needle at rest. */}
        <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -top-16 -right-20 size-72">
          {[38, 66, 96].map((r) => (
            <circle key={r} cx={100} cy={100} r={r} fill="none" className="stroke-asphalt-line" strokeWidth={0.9} />
          ))}
          <g transform="rotate(38 100 100)">
            <polygon points="100,72 93,100 107,100" className="fill-primary" />
            <polygon points="100,122 93,100 107,100" className="fill-asphalt-foreground" />
          </g>
        </svg>
        <div className="relative flex flex-col gap-3">
          <p className="font-heading text-xl font-semibold">{m.appName}</p>
          <h1 className="mt-20 max-w-80 text-[2.75rem] leading-[1.02] text-balance">{m.onbTitle}</h1>
          <p className="text-asphalt-muted">{m.onbSub}</p>
        </div>

      <form
        className="relative flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div id="address-label" className="font-semibold">
          {m.addrLabel}
        </div>
        <Command shouldFilter={false} className="[&_[data-slot=command-input-wrapper]]:h-13 [&_[data-slot=command-input-wrapper]]:border-0">
          <CommandInput
            ref={inputRef}
            aria-labelledby="address-label"
            value={value}
            onValueChange={(v) => {
              setValue(v)
              setError(null)
            }}
            placeholder={m.addrPh}
            autoComplete="street-address"
            className="h-13 text-[17px]"
          />
          {offered.length ? (
            <CommandList>
              <CommandGroup>
                {offered.map((s) => (
                  <CommandItem
                    key={`${s.name}|${s.label}`}
                    value={`${s.name}|${s.label}`}
                    className="min-h-11"
                    onSelect={() => {
                      if (number) {
                        // Street and number complete: picking it is the same as "Los geht's".
                        const full = `${s.name} ${number}`
                        setValue(full)
                        void submit(full)
                        return
                      }
                      const next = `${s.name} `
                      setValue(next)
                      // Caret to the end so the house number goes after the street.
                      requestAnimationFrame(() => {
                        inputRef.current?.focus()
                        inputRef.current?.setSelectionRange(next.length, next.length)
                      })
                    }}
                  >
                    <MapPin aria-hidden />
                    <span className="flex flex-col">
                      <span>{number ? `${s.name} ${number}` : s.name}</span>
                      {streetHint(s.label) ? <span className="text-sm text-muted-foreground">{streetHint(s.label)}</span> : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          ) : null}
        </Command>
        {error ? (
          <p role="alert" className="bg-asphalt-foreground px-3 py-2 font-medium text-asphalt">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="min-h-13 text-[17px] font-semibold disabled:bg-asphalt-line disabled:text-asphalt-foreground disabled:opacity-100" disabled={busy || value.trim().length < 4}>
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {m.addrGo}
        </Button>
      </form>
      </div>

      {/* Without an address: a whole Bezirk (feedback 21.12.2026). No "near you", no Wahlkreis. */}
      <div className="flex flex-col gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="min-h-12 justify-between text-base font-semibold">
              {m.districtPick}
              <ChevronDown aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-(--radix-dropdown-menu-trigger-width)">
            {BEZIRKE.map((b) => (
              <DropdownMenuItem
                key={b}
                className="min-h-11"
                onSelect={() => {
                  setArea(districtArea(b))
                  done()
                }}
              >
                {b}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <p className="text-[15px] text-muted-foreground">{m.districtHint}</p>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-[1.65rem]">{m.youGet}</h2>
        <ul className="divide-y border-y">
          {gets.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3.5 py-3 text-[17px] leading-snug">
              <Icon aria-hidden className="size-6 shrink-0" strokeWidth={1.75} />
              {text}
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-5">
        <LanguageSwitch lang={lang} label={m.language} />
        <Link href="/impressum" className="flex min-h-11 items-center text-sm text-muted-foreground underline">
          {m.impressum}
        </Link>
        <Link href="/datenschutz" className="flex min-h-11 items-center text-sm text-muted-foreground underline">
          {m.privacy}
        </Link>
      </div>
    </div>
  )
}
