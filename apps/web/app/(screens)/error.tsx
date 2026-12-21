"use client"

import { ScreenError } from "@/components/screen-state"

/** Any screen that breaks: our own words and a retry, with the tab bar still there. */
export default function Error({ unstable_retry, reset }: { error: Error; unstable_retry?: () => void; reset?: () => void }) {
  return (
    <div className="pt-16">
      <ScreenError onRetry={() => (unstable_retry ?? reset ?? (() => window.location.reload()))()} />
    </div>
  )
}
