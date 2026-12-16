"use client"

import * as React from "react"

// Followed matters ("Beobachten"), stored only on this device. For each, what the app saw last (number of papers),
// so a new reply or decision shows as new. Max 50.

const KEY = "bk.watch.v1"
const MAX = 50

export type Watched = { id: string; title: string; seenCount: number; addedAt: string }

function read(): Watched[] {
  try {
    const raw = window.localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Watched[]) : []
  } catch {
    return []
  }
}

function write(list: Watched[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
    window.dispatchEvent(new Event("bk-watch"))
  } catch {
    // Storage full or blocked: following just doesn't stick.
  }
}

export function useWatchList() {
  const [list, setList] = React.useState<Watched[]>([])
  React.useEffect(() => {
    const sync = () => setList(read())
    sync()
    window.addEventListener("bk-watch", sync)
    window.addEventListener("storage", sync)
    return () => {
      window.removeEventListener("bk-watch", sync)
      window.removeEventListener("storage", sync)
    }
  }, [])

  const isWatched = React.useCallback((id: string) => list.some((w) => w.id === id), [list])
  const toggle = React.useCallback((id: string, title: string, count: number) => {
    const cur = read()
    write(cur.some((w) => w.id === id) ? cur.filter((w) => w.id !== id) : [{ id, title, seenCount: count, addedAt: new Date().toISOString() }, ...cur])
  }, [])
  const markSeen = React.useCallback((id: string, count: number) => {
    write(read().map((w) => (w.id === id ? { ...w, seenCount: count } : w)))
  }, [])
  return { list, isWatched, toggle, markSeen }
}
