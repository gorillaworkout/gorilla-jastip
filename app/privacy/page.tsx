import type { Metadata } from "next"
import { PublicLegalPage } from "@/components/layout/public-legal-page"

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How JastipdiGW handles the information you send for the jastip service.",
}

export default function PrivacyPage() {
  return (
    <PublicLegalPage title="Privacy Policy">
      <p>
        This page briefly explains how JastipdiGW handles the information you give us when you use this site or contact us about jastip between Indonesia and Japan.
      </p>
      <h2 className="text-white font-semibold pt-2">Data we receive</h2>
      <p>
        We receive the data you send us yourself, such as your name, WhatsApp number, product links, delivery address and proof of payment. We do not ask for OTP codes, passwords or secret data from your marketplace accounts.
      </p>
      <h2 className="text-white font-semibold pt-2">How we use it</h2>
      <p>
        We use the data only to process orders, confirm costs, deliver items and communicate about the service. We do not sell customer data.
      </p>
      <h2 className="text-white font-semibold pt-2">Storage</h2>
      <p>
        Conversations and transaction proof may be stored in the communication channel you choose (such as WhatsApp) and in the internal system the admin uses to run orders. We cannot guarantee the privacy policies of third-party apps.
      </p>
      <h2 className="text-white font-semibold pt-2">Accounts and stored data</h2>
      <p>
        Your trips, customers and money records are stored in your own account. Other users cannot see them. We run the database, so we can technically access stored data, and we do so only to keep the service working or when you ask for help. We can see your name, email, last visit and how many trips and products you have.
      </p>
      <p>
        You can download your data as an Excel file or delete your account in Settings. Deleting removes your trips, customers, payments, photos, order links and money records from the app. Copies in database backups disappear within 7 days.
      </p>
      <h2 className="text-white font-semibold pt-2">Order links</h2>
      <p>
        When you send an order through a seller’s order link, your name, WhatsApp number and order are stored for that seller. Only that seller can read them in the app. Ask the seller, or us, if you want them removed.
      </p>
      <h2 className="text-white font-semibold pt-2">Contact</h2>
      <p>
        Send questions about personal data to our official WhatsApp{" "}
        <a className="text-blue-400 hover:underline" href="https://wa.me/6287700600208">+62 877-0060-0208</a>.
      </p>
      <p className="text-xs text-slate-400">Last updated: January 2027. This is not legal advice.</p>
    </PublicLegalPage>
  )
}
