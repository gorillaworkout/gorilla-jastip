import type { Metadata } from "next"
import { PublicLegalPage } from "@/components/layout/public-legal-page"

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Short terms for using the JastipdiGW jastip service.",
}

export default function TermsPage() {
  return (
    <PublicLegalPage title="Terms of Service">
      <p>
        By using this site or placing an order, you agree to the short terms below. They explain how we operate and are not a complete formal contract.
      </p>
      <h2 className="text-white font-semibold pt-2">Services</h2>
      <p>
        JastipdiGW brings items between Indonesia and Japan and checks out from Japanese marketplaces, subject to stock, the departure schedule and cost confirmation. The final price is calculated after we check the product, shipping and exchange rate.
      </p>
      <h2 className="text-white font-semibold pt-2">Payment</h2>
      <p>
        Pay only to the official account or channel that we confirm (in the name of Bayu Darmawan). Do not transfer to any other name. Orders are processed after payment is confirmed.
      </p>
      <h2 className="text-white font-semibold pt-2">Items and risk</h2>
      <p>
        Availability, store prices and delivery times can change. Preloved, limited or custom items may differ from the photo. Damage caused by a courier follows that courier&apos;s claim process.
      </p>
      <h2 className="text-white font-semibold pt-2">Items we do not accept</h2>
      <p>
        We may refuse items that are illegal, dangerous or cannot reasonably be shipped (such as items without the required documents).
      </p>
      <h2 className="text-white font-semibold pt-2">Contact</h2>
      <p>
        Questions about these terms:{" "}
        <a className="text-blue-400 hover:underline" href="https://wa.me/6287700600208">+62 877-0060-0208</a>.
      </p>
      <p className="text-xs text-slate-400">Last updated: September 2026. This is not legal advice.</p>
    </PublicLegalPage>
  )
}
