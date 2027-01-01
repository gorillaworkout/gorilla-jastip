"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import type { OrderRequest } from "@/lib/jastip-data"

interface SameCustomerDialogProps {
  request: OrderRequest
  knownPhone: string
  onSame: () => void
  onOther: (name: string) => void
  onClose: () => void
}

export function SameCustomerDialog({ request, knownPhone, onSame, onOther, onClose }: SameCustomerDialogProps) {
  const name = request.customerName.trim()
  const otherName = `${name.slice(0, 90)} (${request.phone.replace(/\D/g, "").slice(-4) || "2"})`
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className={`${uangkuhTheme} max-h-[92dvh] overflow-y-auto sm:max-w-md`}>
        <DialogHeader className="text-left">
          <DialogTitle className="break-words text-xl">Is this the {name} you know?</DialogTitle>
          <DialogDescription className="break-words">
            You already have a customer called {name}, {knownPhone ? `with number ${knownPhone}` : "without a saved number"}. This request came from {request.phone || "someone without a number"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Button className="h-12 w-full text-base" onClick={onSame}>Yes, same person</Button>
          <Button variant="outline" className="h-auto min-h-12 w-full whitespace-normal break-words text-base" onClick={() => onOther(otherName)}>No, save as {otherName}</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
