import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { getMessages } from "@/lib/i18n"

// Placeholder until Sameer provides the content (PRD → MVP → Decisions and checks).
export default async function Page() {
  const { m } = await getMessages()

  return (
    <div className="flex flex-col gap-4">
      <Button asChild variant="outline" className="min-h-11 self-start">
        <Link href="/profil">
          <ArrowLeft aria-hidden />
          {m.back}
        </Link>
      </Button>
      <h1 className="text-lg font-bold">{m.impressum}</h1>
      <Card className="border-dashed">
        <CardContent className="text-sm text-muted-foreground">{m.impressumTbd}</CardContent>
      </Card>
    </div>
  )
}
