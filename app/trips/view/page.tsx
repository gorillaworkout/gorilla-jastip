"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ArrowLeft, MoreHorizontal, Plus } from "lucide-react"
import { AuthGuard } from "@/components/auth/auth-guard"
import { BillDialog, CustomerDialog, PaymentDialog } from "@/components/trips/customer-dialogs"
import { ExpenseDialog } from "@/components/trips/expense-dialog"
import { ExpensesView } from "@/components/trips/expenses-view"
import { LinkView } from "@/components/trips/link-view"
import { OrdersView } from "@/components/trips/orders-view"
import { ProductDialog, type PhotoChange } from "@/components/trips/product-dialog"
import { SameCustomerDialog } from "@/components/trips/same-customer-dialog"
import { LoadState, TripsShell } from "@/components/trips/shell"
import { ShoppingView } from "@/components/trips/shopping-view"
import { TripDialog } from "@/components/trips/trip-dialog"
import { TripFigures } from "@/components/trips/trip-figures"
import { phoneOf, useBillSettings, useJastip, useOrderForm, usePhotos, useSaver } from "@/components/trips/use-jastip"
import { Button } from "@/components/ui/button"
import { useToast } from "@/hooks/use-toast"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { formatDate } from "@/components/uangkuh/shared"
import { uangkuhTheme } from "@/components/uangkuh/theme"
import theme from "@/components/uangkuh/uangkuh.module.css"
import {
  acceptRequest, addPayment, deleteExpense, deletePayment, deletePhoto, deleteProduct, deleteTrip, isSameNameOnly, markUnpaid, removeAllRequests, removeRequest, replaceOrderForm, saveBillSettings, saveCustomer, saveExpense,
  saveOrderForm, savePhoto, saveProduct, saveTrip, setBought, setCurrentTrip, type Customer, type OrderRequest, type ProductInput,
} from "@/lib/jastip-data"
import { plural } from "@/lib/plural"
import { customerBalances, customerKey, formatMoney, tripSummary, type CustomerBalance, type Product, type TripExpense } from "@/lib/trip-money"

const VIEWS = ["Orders", "Shopping", "Expenses", "Order link"] as const
type View = (typeof VIEWS)[number]

type Panel =
  | { type: "trip" }
  | { type: "product"; product: Product | null; customer: string }
  | { type: "expense"; expense: TripExpense | null; category?: string }
  | { type: "customer"; name: string }
  | { type: "payment"; customer: CustomerBalance }
  | { type: "bill"; customer: CustomerBalance }
  | { type: "same"; request: OrderRequest }

function TripContent() {
  const id = useSearchParams().get("id") ?? ""
  const router = useRouter()
  const save = useSaver()
  const { toast } = useToast()
  const jastip = useJastip()
  const photos = usePhotos(id)
  const settings = useBillSettings()
  const trip = jastip.trips.find((item) => item.id === id)
  const { form, requests } = useOrderForm(trip?.orderFormId ?? "")
  const [view, setView] = useState<View>("Orders")
  const [panel, setPanel] = useState<Panel | null>(null)
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("view")
    if (wanted === "shopping") setView("Shopping")
    if (wanted === "link") setView("Order link")
  }, [])
  const [deleting, setDeleting] = useState(false)

  const products = useMemo(() => jastip.products.filter((item) => item.tripId === id).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()), [jastip.products, id])
  const payments = useMemo(() => jastip.payments.filter((item) => item.tripId === id).sort((a, b) => a.date.localeCompare(b.date)), [jastip.payments, id])
  const expenses = useMemo(() => jastip.expenses.filter((item) => item.tripId === id), [jastip.expenses, id])
  const customers = useMemo(() => customerBalances(products, payments), [products, payments])
  const summary = useMemo(() => tripSummary({ products, payments, expenses }), [products, payments, expenses])

  if (jastip.failed || jastip.loading || deleting) return <TripsShell title="Trip">{deleting ? <p role="status" className="py-16 text-muted-foreground">Deleting the trip…</p> : <LoadState failed={jastip.failed} />}</TripsShell>
  if (!trip) {
    return (
      <TripsShell title="Trip">
        <div className="py-16">
          <p className="text-lg font-semibold">This trip isn’t here.</p>
          <p className="mt-1 text-muted-foreground">It may have been deleted, or it belongs to another account.</p>
          <Button asChild className="mt-4 h-11"><Link href="/trips">All trips</Link></Button>
        </div>
      </TripsShell>
    )
  }

  const close = () => setPanel(null)
  // Nama yang sudah pernah dipakai di trip mana pun
  const customerNames = [...new Map([...jastip.products, ...jastip.payments].map((item) => [customerKey(item.customerName), item.customerName.trim()])).values()].sort()
  const shops = [...new Set(jastip.products.map((item) => item.shop).filter(Boolean))].sort()
  const lastRate = trip.usualRate || [...products].reverse().find((item) => item.exchangeRate > 0)?.exchangeRate || 0
  const addProduct = (customer = "") => setPanel({ type: "product", product: null, customer })

  const storeProduct = (editing: Product | null) => (input: ProductInput, change: PhotoChange | null, addAnother: boolean) => {
    const { id: productId, saved } = saveProduct(editing?.id ?? null, trip.id, input)
    save(saved, addAnother ? undefined : editing ? "Product saved" : "Product added")
    if (change) save(change.photo ? savePhoto(productId, trip.id, change.photo) : deletePhoto(productId))
    if (!addAnother) close()
  }

  // Menyentuh data bersama di server, jadi tidak bisa ditunda seperti penyimpanan lain
  const online = (action: string) => {
    if (navigator.onLine) return true
    toast({ title: "You are offline", description: `Connect to the internet to ${action}.`, variant: "destructive" })
    return false
  }

  const accept = (request: OrderRequest, customer: Customer) => {
    close()
    save(acceptRequest({ ...trip, usualRate: lastRate }, request, customer).then((accepted) => {
      toast({ title: accepted ? `${request.itemName} added to the trip` : "This request was already handled on another device" })
    }))
  }

  const review = (request: OrderRequest) => {
    if (!online("add this request")) return
    const phone = phoneOf(jastip.customers, request.customerName)
    if (isSameNameOnly(customerNames, phone, request)) return setPanel({ type: "same", request })
    accept(request, { name: request.customerName, phone })
  }

  const removeTrip = async () => {
    if (!online("delete this trip")) return
    if (!confirm(`Delete "${trip.name}"? This also deletes its ${plural(products.length, "product")}, ${plural(payments.length, "payment")} and ${plural(expenses.length, "expense")}. This can’t be undone.`)) return
    close()
    setDeleting(true)
    try {
      await deleteTrip(trip)
      router.replace("/trips")
    } catch (error) {
      setDeleting(false)
      save(Promise.reject(error))
    }
  }

  const counts: Partial<Record<View, number>> = { Shopping: summary.toBuy, "Order link": requests.length }

  return (
    <TripsShell title={trip.name}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href="/trips" className="-ml-1 inline-flex min-h-9 items-center gap-1 rounded px-1 text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft aria-hidden className="h-4 w-4" />All trips</Link>
          <h1 className="break-words text-xl font-semibold">{trip.name}</h1>
          <p className="text-sm text-muted-foreground">{formatDate(trip.startDate, { day: "numeric", month: "short" })} to {formatDate(trip.endDate, { day: "numeric", month: "short", year: "numeric" })}{trip.isActive && ", current trip"}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label="Trip options"><MoreHorizontal className="h-5 w-5" /></Button></DropdownMenuTrigger>
          <DropdownMenuContent align="end" className={`${uangkuhTheme} w-56`}>
            <DropdownMenuItem className="min-h-11" onSelect={() => setPanel({ type: "trip" })}>Edit trip</DropdownMenuItem>
            {!trip.isActive && <DropdownMenuItem className="min-h-11" onSelect={() => save(setCurrentTrip(trip.id, jastip.trips), `${trip.name} is now the current trip`)}>Make this the current trip</DropdownMenuItem>}
            <DropdownMenuItem className="min-h-11 text-[color:var(--out)]" onSelect={() => void removeTrip()}>Delete trip</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-5"><TripFigures summary={summary} /></div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="View" className="relative grid w-full grid-cols-4 rounded-md bg-[var(--raised)] p-1 sm:w-[30rem]">
          <span aria-hidden className={theme.pill} style={{ "--count": 4, transform: `translateX(${VIEWS.indexOf(view) * 100}%)`, backgroundColor: "hsl(var(--primary))" } as React.CSSProperties} />
          {VIEWS.map((name) => (
            <button key={name} type="button" aria-pressed={view === name} onClick={() => setView(name)} className={`relative h-10 rounded px-0.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring ${view === name ? "text-[color:var(--on-bright)]" : "text-muted-foreground hover:text-foreground"}`}>
              {name}{counts[name] ? <span className="ml-1 font-semibold">{counts[name]}</span> : null}
            </button>
          ))}
        </div>
        {view !== "Order link" && <Button className="hidden h-11 px-5 md:inline-flex" onClick={() => view === "Expenses" ? setPanel({ type: "expense", expense: null }) : addProduct()}><Plus className="h-4 w-4" />{view === "Expenses" ? "Add expense" : "Add product"}</Button>}
      </div>

      {view === "Orders" && (
        <OrdersView
          customers={customers}
          onAdd={addProduct}
          onEditProduct={(product) => setPanel({ type: "product", product, customer: "" })}
          onPay={(customer) => setPanel({ type: "payment", customer })}
          onBill={(customer) => setPanel({ type: "bill", customer })}
          onEditCustomer={(name) => setPanel({ type: "customer", name })}
          onDeletePayment={(payment) => { if (confirm(`Delete this payment of ${formatMoney(payment.amount)}?`)) save(deletePayment(payment.id), "Payment deleted") }}
        />
      )}
      {view === "Shopping" && <ShoppingView trip={trip} products={products} photos={photos} onToggle={(product) => save(setBought(product.id, !product.isBought))} onEdit={(product) => setPanel({ type: "product", product, customer: "" })} />}
      {view === "Expenses" && <ExpensesView trip={trip} summary={summary} expenses={expenses} onAdd={(category) => setPanel({ type: "expense", expense: null, category })} onEdit={(expense) => setPanel({ type: "expense", expense })} />}
      {view === "Order link" && (
        <LinkView
          trip={trip}
          form={form}
          requests={requests}
          sellerName={settings.sellerName}
          onSave={(input, message) => save(saveOrderForm(trip, input).saved, message)}
          onAccept={review}
          onRemove={(request) => { if (online("remove this request") && confirm(`Remove the request for "${request.itemName}" from ${request.customerName}?`)) save(removeRequest(trip.orderFormId, request.id), "Request removed") }}
          onRemoveAll={() => { if (online("remove the requests") && confirm(`Remove all ${plural(requests.length, "request")}? This can’t be undone.`)) save(removeAllRequests(trip.orderFormId), "Requests removed") }}
          onReplace={(input) => { if (online("create a new link") && confirm(`Create a new link? The old link stops working${requests.length ? ` and its ${plural(requests.length, "request")} will be deleted` : ""}.`)) save(replaceOrderForm(trip, input), "New order link created") }}
        />
      )}

      {view !== "Order link" && (
        <Button className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 right-4 z-10 h-14 text-base shadow-lg md:hidden" onClick={() => view === "Expenses" ? setPanel({ type: "expense", expense: null }) : addProduct()}>
          <Plus className="h-5 w-5" />{view === "Expenses" ? "Add expense" : "Add product"}
        </Button>
      )}

      {panel?.type === "trip" && <TripDialog editing={trip} onClose={close} onDelete={() => void removeTrip()} onSave={(input) => { save(saveTrip(trip.id, input, jastip.trips).saved, "Trip saved"); close() }} />}
      {panel?.type === "product" && (
        <ProductDialog
          trip={trip}
          editing={panel.product}
          customer={panel.customer}
          customerNames={customerNames}
          shops={shops}
          lastRate={lastRate}
          photo={panel.product ? photos[panel.product.id] : ""}
          onSave={storeProduct(panel.product)}
          onUnpay={() => { if (panel.product) { save(markUnpaid(panel.product.id), "Marked as not paid"); close() } }}
          onDelete={panel.product ? () => { if (panel.product && confirm(`Delete "${panel.product.itemName}"?`)) { save(deleteProduct(panel.product.id), "Product deleted"); close() } } : undefined}
          onClose={close}
        />
      )}
      {panel?.type === "same" && (
        <SameCustomerDialog
          request={panel.request}
          knownPhone={phoneOf(jastip.customers, panel.request.customerName)}
          onSame={() => accept(panel.request, { name: panel.request.customerName, phone: phoneOf(jastip.customers, panel.request.customerName) })}
          onOther={(name) => accept(panel.request, { name, phone: phoneOf(jastip.customers, name) })}
          onClose={close}
        />
      )}
      {panel?.type === "expense" && (
        <ExpenseDialog
          trip={trip}
          editing={panel.expense}
          startCategory={panel.category}
          lastRate={lastRate}
          onSave={(input) => { save(saveExpense(panel.expense?.id ?? null, trip.id, input).saved, panel.expense ? "Expense saved" : "Expense added"); close() }}
          onDelete={panel.expense ? () => { if (panel.expense && confirm(`Delete "${panel.expense.itemName}"?`)) { save(deleteExpense(panel.expense.id), "Expense deleted"); close() } } : undefined}
          onClose={close}
        />
      )}
      {panel?.type === "customer" && <CustomerDialog name={panel.name} phone={phoneOf(jastip.customers, panel.name)} existing={customerNames} onClose={close} onSave={(customer) => { save(saveCustomer(panel.name, customer, jastip), "Customer saved"); close() }} />}
      {panel?.type === "payment" && <PaymentDialog customer={panel.customer.name} due={panel.customer.due} onClose={close} onSave={(input) => { save(addPayment({ ...input, tripId: trip.id, customerName: panel.customer.name }).saved, "Payment recorded"); close() }} />}
      {panel?.type === "bill" && <BillDialog customer={panel.customer} trip={trip.name} phone={phoneOf(jastip.customers, panel.customer.name)} settings={settings} onSaveSettings={(next) => save(saveBillSettings(next))} onClose={close} />}
    </TripsShell>
  )
}

export default function TripPage() {
  return <AuthGuard><Suspense fallback={null}><TripContent /></Suspense></AuthGuard>
}
