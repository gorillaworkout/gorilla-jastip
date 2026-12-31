import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Jastiper list",
  description: "Find verified JastipdiGW jastipers to bring items between Indonesia and Japan.",
}

export default function JastipersLayout({ children }: { children: import("react").ReactNode }) {
  return children
}
