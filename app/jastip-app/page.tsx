import type { Metadata } from "next"
import Link from "next/link"
import { ProfitDemo } from "@/components/trips/profit-demo"
import { Button } from "@/components/ui/button"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import theme from "@/components/uangkuh/uangkuh.module.css"

export const metadata: Metadata = {
  title: "Jastip app for sellers",
  description: "Track jastip orders, payments and profit per trip. Free, works on your phone, in any currency you shop in.",
  alternates: { canonical: "/jastip-app" },
}

const STAGES = [
  { title: "Before you fly", text: "Share one order link. Customers fill in what they want, and you decide what goes on the trip. They need no account." },
  { title: "In the shop", text: "Your orders turn into a checklist per shop, with photos. Type the price in yen, won or baht, pick a margin, and you have your selling price." },
  { title: "When you’re home", text: "See who still owes you and how much. The bill opens in WhatsApp with every product and deposit filled in, ready for you to send." },
  { title: "The rest of your money", text: "Record daily spending, budgets, recurring bills and debts in Uangkuh. When a trip ends, add its profit with one tap." },
]

export default function JastipAppPage() {
  return (
    <main className={`${uangkuhTheme} min-h-[100dvh]`}>
      <div className="mx-auto max-w-5xl px-4 sm:px-8">
        <header className="flex min-h-16 items-center justify-between gap-3">
          <Link href="/" className="rounded text-lg font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring">JastipdiGW</Link>
          <Button asChild variant="outline" className="h-11"><Link href="/login">Log in</Link></Button>
        </header>

        <section className="pb-16 pt-10 sm:pt-16">
          <h1 className={`${theme.display} max-w-[18ch] text-[2.25rem] leading-[1.1] sm:text-[3.75rem]`}>Know what each jastip trip really earns.</h1>
          <p className="mt-5 max-w-prose text-lg text-muted-foreground">Orders, shopping list, payments and expenses for one trip in one place. It’s free, and other sellers can’t see your customers or numbers.</p>
          <Button asChild className="mt-7 h-12 px-6 text-base"><Link href="/login">Start with Google</Link></Button>
        </section>

        <section aria-labelledby="try-it" className="border-t py-12">
          <h2 id="try-it" className="text-xl font-semibold">Try it with one product</h2>
          <p className="mb-7 mt-1 text-muted-foreground">Change the price, rate or margin. The rate is an example, not today’s rate.</p>
          <ProfitDemo />
        </section>

        <section aria-label="What it does" className="border-t py-12">
          <ol className="grid gap-x-16 gap-y-10 sm:grid-cols-2">
            {STAGES.map((stage) => (
              <li key={stage.title}>
                <h2 className="text-lg font-semibold">{stage.title}</h2>
                <p className="mt-1 max-w-prose text-muted-foreground">{stage.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t py-12">
          <h2 className="text-xl font-semibold">Your data stays yours</h2>
          <p className="mt-2 max-w-prose text-muted-foreground">Download everything as an Excel file or delete your account whenever you want, both from Settings. The <Link href="/privacy" className="text-foreground underline underline-offset-4">privacy policy</Link> explains what we store.</p>
          <Button asChild className="mt-6 h-12 px-6 text-base"><Link href="/login">Start with Google</Link></Button>
        </section>
      </div>
    </main>
  )
}
