import { preconnect } from "react-dom"

import { BaustellenScreen } from "@/components/screens/baustellen"

export default function Page() {
  // The map loads its style, tiles and worker from these hosts; connecting now saves a round trip or two.
  preconnect("https://basemaps.cartocdn.com", { crossOrigin: "anonymous" })
  preconnect("https://tiles.basemaps.cartocdn.com", { crossOrigin: "anonymous" })
  preconnect("https://unpkg.com", { crossOrigin: "anonymous" })
  return <BaustellenScreen />
}
