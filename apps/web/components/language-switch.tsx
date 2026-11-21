"use client"

import { useRouter } from "next/navigation"
import type { Lang } from "@workspace/shared-kernel"

import { ToggleGroup, ToggleGroupItem } from "@workspace/ui/components/toggle-group"

export function LanguageSwitch({ lang, label }: { lang: Lang; label: string }) {
  const router = useRouter()

  return (
    <ToggleGroup
      type="single"
      variant="outline"
      value={lang}
      aria-label={label}
      onValueChange={(value) => {
        if (!value) return
        document.cookie = `lang=${value}; path=/; max-age=31536000; samesite=lax`
        router.refresh()
      }}
    >
      <ToggleGroupItem value="de" className="min-h-11 px-4">
        Deutsch
      </ToggleGroupItem>
      <ToggleGroupItem value="en" className="min-h-11 px-4">
        English
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
