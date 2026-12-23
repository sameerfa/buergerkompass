import {
  Landmark,
  Bike,
  CircleCheck,
  CircleHelp,
  FileSearch,
  Lightbulb,
  MessageSquareWarning,
  Wrench,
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
import type { Domain, IconName, Stage, TopicKey } from "@workspace/shared-kernel"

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

/** Fallbacks when an item has no topic: one icon per stage, else one per domain. */
const STAGE_ICON: Record<Stage, LucideIcon> = { planned: PencilRuler, underway: Construction, done: CircleCheck }
const DOMAIN_ICON: Record<Domain, LucideIcon> = {
  projects: Construction,
  decisions: FileText,
  parliament: Landmark,
  participation: MessageCircle,
  funding: Euro,
  representation: UserRound,
}

/** The icon of an item: its topic first, so the same subject looks the same on the compass, in lists and in the sheet. */
export function iconOf(topic: TopicKey | undefined, stage: Stage | undefined, domain: Domain): LucideIcon {
  return topic ? TOPIC_ICON[topic] : stage ? STAGE_ICON[stage] : DOMAIN_ICON[domain]
}

/** Icons an item names itself, e.g. the concerns under "Wohin mit meinem Anliegen?". */
export const NAMED_ICON: Record<IconName, LucideIcon> = {
  broken: Wrench,
  unsure: CircleHelp,
  search: FileSearch,
  complaint: MessageSquareWarning,
  idea: Lightbulb,
  parliament: Landmark,
}
