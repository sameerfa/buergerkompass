import Link from "next/link"
import { ArrowLeft } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Card, CardContent } from "@workspace/ui/components/card"
import { getMessages } from "@/lib/i18n"

// Placeholder until Sameer provides the content (PRD → MVP → Decisions and checks).
export default async function Page() {
  const { m } = await getMessages()

  return (
    <main className="mx-auto flex min-h-svh max-w-md flex-col gap-4 px-4 py-6">
      <Button asChild variant="outline" className="min-h-11 self-start">
        <Link href="/">
          <ArrowLeft aria-hidden />
          {m.back}
        </Link>
      </Button>
      <h1 className="text-lg font-bold">{m.impressum}</h1>
      <Card className="border-dashed">
        <CardContent className="text-sm text-muted-foreground">{m.impressumTbd}</CardContent>
      </Card>
      <h2 className="font-semibold">{m.statsTitle}</h2>
      <p className="text-sm leading-relaxed">{m.statsText}</p>
    </main>
  )
}
