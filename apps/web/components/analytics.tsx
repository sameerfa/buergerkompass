"use client"

import { Analytics as VercelAnalytics } from "@vercel/analytics/next"

/**
 * Vercel Web Analytics: counts visitors and page views without cookies. Only the page path is sent,
 * never query strings, so no address or street can end up in the statistics.
 */
export function Analytics() {
  return <VercelAnalytics beforeSend={(e) => ({ ...e, url: e.url.split(/[?#]/)[0]! })} />
}
