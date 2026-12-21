"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Building2, ChevronDown, Euro, Landmark, Loader2, MapPin, MessageCircle } from "lucide-react"
import { BEZIRKE, districtArea, type AreaInfo } from "@workspace/shared-kernel"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/ui/components/card"
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from "@workspace/ui/components/command"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@workspace/ui/components/dropdown-menu"
import { useApp } from "@/components/providers"

type Street = { name: string; label: string | null }

export function Onboarding() {
  const { m, setArea } = useApp()
  const router = useRouter()
  const [value, setValue] = React.useState("")
  const [streets, setStreets] = React.useState<Street[]>([])
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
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
      router.replace("/projekte")
    } catch {
      setError(m.loadError)
    } finally {
      setBusy(false)
    }
  }

  const gets = [
    { icon: Building2, text: m.get1 },
    { icon: MessageCircle, text: m.get2 },
    { icon: Euro, text: m.get3 },
    { icon: Landmark, text: m.get4 },
  ]

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="text-sm font-semibold text-muted-foreground">{m.appName}</div>
        <h1 className="text-2xl font-bold leading-tight">{m.onbTitle}</h1>
        <p className="text-sm text-muted-foreground">{m.onbSub}</p>
      </div>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div id="address-label" className="text-sm font-medium">
          {m.addrLabel}
        </div>
        <Command shouldFilter={false} className="rounded-xl border">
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
            className="h-11 text-base"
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
                      {s.label ? <span className="text-xs text-muted-foreground">{s.label}</span> : null}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          ) : null}
        </Command>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <Button type="submit" className="min-h-11" disabled={busy || value.trim().length < 4}>
          {busy ? <Loader2 aria-hidden className="animate-spin" /> : null}
          {m.addrGo}
        </Button>
      </form>

      {/* Without an address: a whole Bezirk (feedback 21.12.2026). No "near you", no Wahlkreis. */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span aria-hidden className="h-px flex-1 bg-border" />
          {m.orDistrict}
          <span aria-hidden className="h-px flex-1 bg-border" />
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="min-h-11 justify-between">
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
                  router.replace("/projekte")
                }}
              >
                {b}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <p className="text-xs text-muted-foreground">{m.districtHint}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{m.youGet}</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="flex flex-col gap-3 text-sm">
            {gets.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-start gap-3">
                <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                {text}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="flex gap-5">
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
