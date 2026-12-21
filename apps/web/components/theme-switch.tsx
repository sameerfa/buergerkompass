"use client"

import * as React from "react"
import { Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"

import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"
import { CHIP } from "@/components/chip"

export function ThemeSwitch({ labels }: { labels: { light: string; dark: string; system: string; title: string } }) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = React.useState(false)
  React.useEffect(() => setMounted(true), [])

  const options = [
    { value: "light", icon: Sun, label: labels.light },
    { value: "dark", icon: Moon, label: labels.dark },
    { value: "system", icon: Monitor, label: labels.system },
  ] as const

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={mounted ? (theme ?? "system") : undefined}
      aria-label={labels.title}
      onValueChange={(v) => v && setTheme(v)}
    >
      {options.map(({ value, icon: Icon, label }) => (
        <ToggleGroupItem key={value} value={value} className={CHIP}>
          <Icon aria-hidden />
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
