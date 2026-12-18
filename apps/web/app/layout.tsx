import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"

import "@workspace/ui/globals.css"
import { Toaster } from "@workspace/ui/components/sonner"
import { Analytics } from "@/components/analytics"
import { AppProviders } from "@/components/providers"
import { ThemeProvider } from "@/components/theme-provider"
import { getLang } from "@/lib/i18n"

// Theme fonts (design E): Fraunces for headings, IBM Plex Sans for text, Plex Mono for file numbers and amounts.
// The files live in ./fonts (latin subset from Fontsource, OFL). Not next/font/google: that downloads
// from Google at build time, and when the download fails the whole deploy fails (it did, twice).
const display = localFont({
  src: [
    { path: "./fonts/fraunces-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/fraunces-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
  fallback: ["Georgia", "serif"],
})
const sans = localFont({
  src: [
    { path: "./fonts/ibm-plex-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/ibm-plex-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
})
const mono = localFont({
  src: [{ path: "./fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" }],
  variable: "--font-code",
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
})

export const metadata: Metadata = {
  title: "Bürgerkompass",
  description: "Was in deiner Gegend in Hamburg passiert, einfach erklärt.",
  applicationName: "Bürgerkompass",
  appleWebApp: { capable: true, title: "Bürgerkompass", statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f1e7" },
    { media: "(prefers-color-scheme: dark)", color: "#1a1713" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const lang = await getLang()

  return (
    <html
      lang={lang}
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} ${mono.variable} font-sans antialiased`}
    >
      <body>
        <ThemeProvider>
          <AppProviders lang={lang}>{children}</AppProviders>
          <Toaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  )
}
