"use client"

import * as React from "react"
import type { ListItem } from "@workspace/shared-kernel"

import { useApp } from "@/components/providers"
import { iconOf } from "@/components/item-icon"
import { DISC, FACE, layout, NEEDLE, shortPlace, type LatLon } from "@/lib/compass"

/**
 * What is closest to your address, in its true direction, with the needle on the picked place.
 * The one drawing of our own in the app (docs/DESIGN.md). Tapping a dot picks it; the list underneath has
 * the same places as real buttons, so screen readers and keyboards use that and get one sentence here.
 * Direction is worked out on the phone from the exact address, which is never sent.
 */
export function Compass({ items, home, picked, onPick }: { items: ListItem[]; home: LatLon; picked: string | null; onPick: (id: string) => void }) {
  const { m, t } = useApp()
  const face = React.useMemo(
    () => layout(items.filter((i) => i.point).map((i) => ({ id: i.id, label: shortPlace(t(i.short) || i.view.title), point: i.point!, distanceM: i.distanceM })), home),
    [items, home, t]
  )
  const target = face.dots.find((d) => d.id === picked) ?? face.dots[0]

  // The needle takes the short way round: 350° → 10° turns 20°, not 340°.
  const [turn, setTurn] = React.useState(0)
  const angle = target?.angle
  React.useEffect(() => {
    if (angle === undefined) return
    setTurn((cur) => cur + (((angle - cur) % 360) + 540) % 360 - 180)
  }, [angle])

  const { cx, cy, r, w, h } = FACE
  return (
    <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={m.compassAria(items.length)} className="notranslate -mx-5 block w-[calc(100%+2.5rem)] font-heading select-none">
      {face.rings.map((ring) => (
        <circle key={ring.metres} cx={cx} cy={cy} r={ring.r} fill="none" className="stroke-asphalt-line" strokeWidth={1.2} />
      ))}
      <rect x={cx - 9} y={cy - r - 10} width={18} height={20} className="fill-asphalt" />
      <text x={cx} y={cy - r + 5.5} textAnchor="middle" fontSize={16} fontWeight={600} className="fill-asphalt-muted">
        N
      </text>
      {items.length
        ? face.rings.map((ring) => (
            <g key={ring.metres}>
              <rect x={ring.x - 21} y={ring.y - 9} width={42} height={18} className="fill-asphalt" />
              <text x={ring.x} y={ring.y + 5} textAnchor="middle" fontSize={14.5} className="fill-asphalt-muted">
                {m.ringMetres(ring.metres)}
              </text>
            </g>
          ))
        : null}

      <g style={{ transform: `rotate(${turn}deg)`, transformOrigin: `${cx}px ${cy}px` }} className="transition-transform duration-500 ease-out motion-reduce:transition-none">
        <polygon points={`${cx},${cy - NEEDLE} ${cx - 10.5},${cy} ${cx + 10.5},${cy}`} className="fill-primary" />
        <polygon points={`${cx},${cy + NEEDLE * 0.8} ${cx - 10.5},${cy} ${cx + 10.5},${cy}`} className="fill-asphalt-foreground" />
      </g>

      {/* The picked one last, so it lies on top where places overlap. */}
      {[...face.dots].sort((a, b) => Number(a.id === target?.id) - Number(b.id === target?.id)).map((d) => {
        const on = d.id === target?.id
        const item = items.find((i) => i.id === d.id)!
        const Icon = iconOf(item.topics?.[0], item.stage, item.view.ref.domain)
        return (
          <g key={d.id} onClick={() => onPick(d.id)} className="cursor-pointer">
            <circle cx={d.x} cy={d.y} r={22} fill="transparent" />
            <circle cx={d.x} cy={d.y} r={DISC} className={on ? "fill-primary" : "fill-asphalt-foreground"} />
            <Icon aria-hidden x={d.x - 8.5} y={d.y - 8.5} width={17} height={17} strokeWidth={2.1} className="text-asphalt" />
            {d.label ? (
              <text x={d.label.x} y={d.label.y + 5.5} textAnchor={d.label.anchor} fontSize={17} fontWeight={on ? 600 : 500} className="fill-asphalt-foreground">
                {d.label.text}
              </text>
            ) : null}
          </g>
        )
      })}
    </svg>
  )
}
