import { redirect } from "next/navigation"

// Onboarding (address → area keys) lands here in build step 2; until then start on Projekte.
export default function Page() {
  redirect("/projekte")
}
