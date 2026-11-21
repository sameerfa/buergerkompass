import { CircleCheck, Construction, Euro, FileText, MessageCircle, PencilRuler, UserRound, type LucideIcon } from "lucide-react"
import type { Domain, Stage } from "@workspace/shared-kernel"

/** One icon + colour per stage (theme tokens), else one icon per domain. Shown in list rows and the sheet. */
const STAGE: Record<Stage, { icon: LucideIcon; tile: string }> = {
  planned: { icon: PencilRuler, tile: "bg-stage-planned-bg text-stage-planned" },
  underway: { icon: Construction, tile: "bg-stage-underway-bg text-stage-underway" },
  done: { icon: CircleCheck, tile: "bg-stage-done-bg text-stage-done" },
}

const DOMAIN: Record<Domain, { icon: LucideIcon; tile: string }> = {
  projects: { icon: Construction, tile: "bg-stage-underway-bg text-stage-underway" },
  decisions: { icon: FileText, tile: "bg-secondary text-secondary-foreground" },
  participation: { icon: MessageCircle, tile: "bg-act-bg text-act" },
  funding: { icon: Euro, tile: "bg-stage-planned-bg text-stage-planned" },
  representation: { icon: UserRound, tile: "bg-secondary text-secondary-foreground" },
}

export function ItemIcon({ stage, domain, className = "" }: { stage?: Stage; domain: Domain; className?: string }) {
  const { icon: Icon, tile } = stage ? STAGE[stage] : DOMAIN[domain]
  return (
    <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tile} ${className}`}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  )
}
