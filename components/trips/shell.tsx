"use client"

import { MobileHeader } from "@/components/layout/mobile-header"
import { Sidebar } from "@/components/layout/sidebar"
import { Button } from "@/components/ui/button"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import { useBodyTheme } from "@/components/uangkuh/use-body-theme"

export function TripsShell({ title, children }: { title: string; children: React.ReactNode }) {
  useBodyTheme()
  return (
    <div className={`${uangkuhTheme} flex h-[100dvh]`}>
      <Sidebar />
      <main className="relative min-w-0 flex-1 overflow-auto pb-28 md:pb-12">
        <MobileHeader title={title} />
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-8">{children}</div>
      </main>
    </div>
  )
}

export function LoadState({ failed }: { failed: boolean }) {
  if (!failed) return <p role="status" className="py-16 text-muted-foreground">Loading your trips…</p>
  return (
    <div role="alert" className="py-16">
      <p className="font-semibold">Could not load your trips.</p>
      <p className="mt-1 text-muted-foreground">Check your connection, then try again. Nothing was deleted.</p>
      <Button className="mt-4 h-11" onClick={() => window.location.reload()}>Try again</Button>
    </div>
  )
}
