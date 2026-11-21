import { redirect } from "next/navigation"

// Start on Heute: what's new near you, then one tap into the details.
export default function Page() {
  redirect("/heute")
}
