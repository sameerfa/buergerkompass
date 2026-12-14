import {
  Landmark,
  Bike,
  CircleCheck,
  Construction,
  Euro,
  FileText,
  Globe,
  GraduationCap,
  HeartHandshake,
  House,
  MessageCircle,
  PencilRuler,
  ShieldCheck,
  Stethoscope,
  TreeDeciduous,
  UserRound,
  type LucideIcon,
} from "lucide-react"
import type { Domain, Stage, TopicKey } from "@workspace/shared-kernel"

/** One icon per topic (PRD taxonomy). Shown in rows, topic chips and the sheet's topic tag. */
export const TOPIC_ICON: Record<TopicKey, LucideIcon> = {
  wohnen: House,
  verkehr: Bike,
  familie: GraduationCap,
  klima: TreeDeciduous,
  geld: Euro,
  leben: HeartHandshake,
  sicherheit: ShieldCheck,
  gesundheit: Stethoscope,
  migration: Globe,
}

/** Fallbacks when an item has no topic: one icon + colour per stage, else one icon per domain. */
const STAGE: Record<Stage, { icon: LucideIcon; tile: string }> = {
  planned: { icon: PencilRuler, tile: "bg-stage-planned-bg text-stage-planned" },
  underway: { icon: Construction, tile: "bg-stage-underway-bg text-stage-underway" },
  done: { icon: CircleCheck, tile: "bg-stage-done-bg text-stage-done" },
}

const DOMAIN: Record<Domain, { icon: LucideIcon; tile: string }> = {
  projects: { icon: Construction, tile: "bg-stage-underway-bg text-stage-underway" },
  decisions: { icon: FileText, tile: "bg-secondary text-secondary-foreground" },
  parliament: { icon: Landmark, tile: "bg-secondary text-secondary-foreground" },
  participation: { icon: MessageCircle, tile: "bg-act-bg text-act" },
  funding: { icon: Euro, tile: "bg-stage-planned-bg text-stage-planned" },
  representation: { icon: UserRound, tile: "bg-secondary text-secondary-foreground" },
}

export function ItemIcon({
  topic,
  stage,
  domain,
  className = "",
}: {
  topic?: TopicKey
  stage?: Stage
  domain: Domain
  className?: string
}) {
  const { icon: Icon, tile } = topic
    ? { icon: TOPIC_ICON[topic], tile: "bg-secondary text-secondary-foreground" }
    : stage
      ? STAGE[stage]
      : DOMAIN[domain]
  return (
    <span aria-hidden className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tile} ${className}`}>
      <Icon className="size-5" strokeWidth={1.75} />
    </span>
  )
}
