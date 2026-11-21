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
      <ToggleGroupItem value="de" aria-label="Deutsch" lang="de" className="min-h-11 min-w-14 px-4 font-semibold">
        DE
      </ToggleGroupItem>
      <ToggleGroupItem value="en" aria-label="English" lang="en" className="min-h-11 min-w-14 px-4 font-semibold">
        EN
      </ToggleGroupItem>
    </ToggleGroup>
  )
}
