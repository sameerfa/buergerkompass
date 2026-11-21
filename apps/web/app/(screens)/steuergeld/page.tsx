import { ComingSoon } from "@/components/coming-soon"
import { getMessages } from "@/lib/i18n"

export default async function Page() {
  const { m } = await getMessages()
  return <ComingSoon title={m.soonTitle} text={m.soon.steuergeld} />
}
