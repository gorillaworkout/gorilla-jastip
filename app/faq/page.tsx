import type { Metadata } from "next"
import { PublicLegalPage } from "@/components/layout/public-legal-page"

export const metadata: Metadata = {
  title: "FAQ",
  description: "Common questions about the JastipdiGW jastip service.",
}

export default function FaqPage() {
  return (
    <PublicLegalPage title="FAQ">
      <h2 className="text-white font-semibold">How do I start an order?</h2>
      <p>
        Send the item link or photo, the quantity and the delivery address to our official WhatsApp. We estimate the cost and start once you confirm.
      </p>
      <h2 className="text-white font-semibold">Which marketplaces can you check out from?</h2>
      <p>
        Mostly Japanese marketplaces such as Mercari, Amazon JP and Yahoo, plus physical stores depending on the trip. The item must still be in stock when we check.
      </p>
      <h2 className="text-white font-semibold">How long does delivery take?</h2>
      <p>
        It depends on the departure schedule and the type of item. See Departures on the home page or ask the admin for the current estimate.
      </p>
      <h2 className="text-white font-semibold">Can I send items from Indonesia to Japan?</h2>
      <p>Yes. We serve both directions (ID ⇄ JP), following the available trip schedule.</p>
      <h2 className="text-white font-semibold">How do I know this is not a scam?</h2>
      <p>
        Payments go only to the official name listed here, we communicate openly, and we never ask for an OTP. If in doubt, check first with the WhatsApp number on this site.
      </p>
      <p>
        Still have questions?{" "}
        <a className="text-blue-400 hover:underline" href="https://wa.me/6287700600208">Chat on WhatsApp</a>.
      </p>
    </PublicLegalPage>
  )
}
