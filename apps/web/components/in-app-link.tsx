"use client"

import * as React from "react"

import { useApp } from "@/components/providers"
import { trackOut } from "@/lib/track"

type Props = Omit<React.ComponentProps<"a">, "href" | "target" | "onClick"> & {
  href: string
  /** Shown as the reader's title until the page's own title has loaded. */
  label?: string
  /** Inside the sheet: open in the sheet's reader (with "Zurück"). Default: the reader on its own. */
  onOpen?: (url: string, label?: string) => void
}

/**
 * A link to a source (feedback 21.12.2026): a tap reads it inside the app, in the bottom sheet, and counts it
 * (/quelle/link/…). Only when the person asks for it (Cmd/Ctrl/Shift-click, middle click, long press) does the
 * browser open it in a new tab. Still a real <a href>, so that keeps working and screen readers announce a link.
 */
export function InAppLink({ href, label, onOpen, children, ...rest }: Props) {
  const { openLink } = useApp()
  return (
    <a
      {...rest}
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
          trackOut(href)
          return
        }
        e.preventDefault()
        ;(onOpen ?? openLink)(href, label)
      }}
      onAuxClick={() => trackOut(href)}
    >
      {children}
    </a>
  )
}
