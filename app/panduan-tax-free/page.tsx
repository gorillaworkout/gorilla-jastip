import Link from "next/link"

export const metadata = {
  title: "Guide to Tax-Free Shopping in Japan | JastipdiGW",
  description:
    "A general guide to tax-free shopping in Japan for visitors: who qualifies, how to claim it in store and what to watch for.",
}

export default function TaxFreeGuidePage() {
  return (
    <main className="min-h-[100dvh] bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <Link href="/" className="text-sm text-blue-400 hover:underline">
          Back to home
        </Link>
        <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight">
          Guide to tax-free shopping in Japan
        </h1>
        <p className="mt-3 text-slate-300">
          A general guide for visitors shopping in Japan. Rules can change, so always check the latest information at the store where you shop.
        </p>

        <section className="mt-8">
          <h2 className="text-xl font-bold">What tax-free means</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Japan charges consumption tax on domestic purchases. Short-term visitors can buy without the tax at licensed tax-free stores, as long as they meet the conditions. The tax-free sign is usually shown in the shop window or near the cashier.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Who can use tax-free</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            It is meant for visitors from outside Japan with short-term stay status. You must bring your passport when shopping, because the store records its details for the tax-free process. It cannot be done without a passport.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">How to claim in store</h2>
          <ol className="mt-2 list-decimal pl-5 space-y-2 text-sm leading-relaxed text-slate-300">
            <li>Choose a store that offers tax-free. There is usually a label on the door or at the cashier.</li>
            <li>When you pay, say that you want tax-free and show your passport.</li>
            <li>Follow the directions of the cashier or tax-free counter. Some stores do it at the cashier, others at a separate counter.</li>
            <li>Keep the receipts and purchase documents until you leave Japan.</li>
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Consumables and general goods</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Consumables such as food, drinks and cosmetics are usually sealed in a bag and should not be opened while you are in Japan. General goods such as clothes, bags and electronics can generally be used during the trip. If in doubt, ask the store staff before you pay.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Quick tips</h2>
          <ul className="mt-2 list-disc pl-5 space-y-2 text-sm leading-relaxed text-slate-300">
            <li>Bring your passport every time you shop. Do not leave it at the hotel.</li>
            <li>Ask each store about its minimum purchase, because the rules can differ.</li>
            <li>Keep all receipts in one place so they are easy to show if asked.</li>
            <li>If you shop through jastip, ask the admin whether the item you want can be bought tax-free.</li>
          </ul>
        </section>

        <section className="mt-8 rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <h2 className="font-bold">Want something from Japan?</h2>
          <p className="mt-1 text-sm text-slate-300">
            Send us the item details and we will handle it from Japan.
          </p>
          <a
            className="mt-3 inline-block rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            href="https://wa.me/6287700600208?text=Hello%2C%20I%20would%20like%20to%20ask%20about%20ordering%20items%20from%20Japan"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ask on WhatsApp
          </a>
        </section>
      </div>
    </main>
  )
}
