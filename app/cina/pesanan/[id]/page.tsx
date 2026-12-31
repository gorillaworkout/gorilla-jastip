"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getCinaOrder, deleteCinaOrder, updateCinaOrder } from "@/lib/cina-service";
import { useAuth } from "@/contexts/auth-context";
import {
  CINA_STATUS_FLOW,
  CINA_STATUS_META,
  formatRupiah,
  formatTanggal,
  type CinaOrder,
  type CinaStatus,
} from "@/lib/cina";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

const ALL_STATUSES: CinaStatus[] = [...CINA_STATUS_FLOW, "bermasalah"];

function waLink(wa: string): string | null {
  const digits = wa.replace(/[^0-9]/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

export default function CinaPesananDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const [order, setOrder] = useState<CinaOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [status, setStatus] = useState<CinaStatus>("inquiry");
  const [chinaTracking, setChinaTracking] = useState("");
  const [domesticTracking, setDomesticTracking] = useState("");
  const [notes, setNotes] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [estimasiBeli, setEstimasiBeli] = useState("");
  const [biayaForwarder, setBiayaForwarder] = useState("");
  const [biayaJne, setBiayaJne] = useState("");
  const [biayaTakTerduga, setBiayaTakTerduga] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getCinaOrder(id)
      .then((row) => {
        if (!active) return;
        if (!row) {
          setNotFound(true);
        } else {
          setOrder(row);
          setStatus(row.status);
          setChinaTracking(row.chinaTracking);
          setDomesticTracking(row.domesticTracking);
          setNotes(row.notes);
          setHargaJual(row.hargaJual != null ? String(row.hargaJual) : "");
          setEstimasiBeli(row.estimateIdr != null ? String(row.estimateIdr) : "");
          setBiayaForwarder(row.biayaForwarder != null ? String(row.biayaForwarder) : "");
          setBiayaJne(row.biayaJne != null ? String(row.biayaJne) : "");
          setBiayaTakTerduga(row.biayaTakTerduga != null ? String(row.biayaTakTerduga) : "");
        }
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function handleSave() {
    if (!order?.id) return;
    setSaving(true);
    setMessage("");
    try {
      await updateCinaOrder(order.id, {
        status,
        hargaJual: hargaJual.trim() ? Number(hargaJual.replace(/[^0-9]/g, "")) || null : null,
        estimateIdr: estimasiBeli.trim() ? Number(estimasiBeli.replace(/[^0-9]/g, "")) || null : null,
        biayaForwarder: biayaForwarder.trim() ? Number(biayaForwarder.replace(/[^0-9]/g, "")) || null : null,
        biayaJne: biayaJne.trim() ? Number(biayaJne.replace(/[^0-9]/g, "")) || null : null,
        biayaTakTerduga: biayaTakTerduga.trim() ? Number(biayaTakTerduga.replace(/[^0-9]/g, "")) || null : null,
        chinaTracking: chinaTracking.trim(),
        domesticTracking: domesticTracking.trim(),
        notes: notes.trim(),
      });
      const fresh = await getCinaOrder(order.id);
      if (fresh) setOrder(fresh);
      setMessage("Changes saved.");
    } catch (cause) {
      console.error("Could not save the China order", cause);
      setMessage("Could not save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!order?.id) return;
    setDeleting(true);
    try {
      await deleteCinaOrder(order.id);
      router.push("/cina/pesanan");
    } catch (cause) {
      console.error("Could not delete the China order", cause);
      setMessage("Could not delete. Check your connection and try again.");
      setDeleting(false);
    }
  }

  if (loading) {
    return <p className="py-12 text-center text-sm text-muted-foreground">Loading…</p>;
  }

  if (notFound || !order) {
    return (
      <div className="py-12 text-center">
        <p className="text-sm text-muted-foreground">Order not found.</p>
        <Link href="/cina/pesanan" className="mt-3 inline-block text-sm font-semibold text-primary">
          &larr; Back to the list
        </Link>
      </div>
    );
  }

  const meta = CINA_STATUS_META[order.status];
  const currentIdx = CINA_STATUS_FLOW.indexOf(order.status);
  const wa = waLink(order.customerWa);
  const biayaTotal =
    (order.biayaForwarder ?? 0) + (order.biayaJne ?? 0) + (order.biayaTakTerduga ?? 0);
  const untungBersih =
    order.hargaJual != null && order.estimateIdr != null
      ? (order.hargaJual - order.estimateIdr) * order.quantity - biayaTotal
      : null;
  const stepGuide: { label: string; done?: boolean }[] = (() => {
    switch (order.status) {
      case "inquiry":
        return [
          {
            label: "Customer and product details are complete",
            done: Boolean(order.customerName && order.productName),
          },
        ];
      case "quotation":
        return [
          { label: "Selling price (what the customer pays)", done: order.hargaJual != null },
          { label: "Estimated buying price in China", done: order.estimateIdr != null },
        ];
      case "menunggu_pembayaran":
        return [{ label: "Nothing to fill in, just wait for the customer to pay" }];
      case "dibayar":
        return [{ label: "Nothing to fill in, payment is verified and the item is ready to buy" }];
      case "dibeli":
        return [
          {
            label: "Actual buying price (update Estimated buying price if it differs)",
            done: order.estimateIdr != null,
          },
        ];
      case "dikirim_cina":
        return [
          { label: "China / forwarder tracking number", done: Boolean(order.chinaTracking) },
          { label: "Forwarder fee (shipping from China to Indonesia)", done: order.biayaForwarder != null },
        ];
      case "diterima_id":
        return [
          {
            label: "Nothing to fill in, just check the items; add Unexpected costs if there are any",
          },
        ];
      case "sortir_repack":
        return [{ label: "Unexpected costs (e.g. extra repacking) if there are any" }];
      case "dikirim_kurir":
        return [
          { label: "Domestic courier tracking number", done: Boolean(order.domesticTracking) },
          { label: "JNE fee (shipping to the customer)", done: order.biayaJne != null },
        ];
      case "selesai":
        return [{ label: "Nothing to fill in, see Money details for the final net profit" }];
      case "bermasalah":
        return [{ label: "Describe the problem in Team notes", done: Boolean(order.notes) }];
      default:
        return [];
    }
  })();

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-lg font-black">{order.orderId}</h1>
          <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", meta.badge)}>
            {meta.label}
          </span>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">{meta.hint}</p>
      </div>

      <section className="space-y-1 rounded-xl border bg-card p-3 text-sm">
        <p className="font-semibold">{order.productName}</p>
        {order.productLink && (
          <a
            href={order.productLink}
            target="_blank"
            rel="noreferrer"
            className="break-all text-xs font-medium text-primary"
          >
            Open product link &rarr;
          </a>
        )}
        <p className="text-muted-foreground">
          {order.customerName}
          {wa ? (
            <>
              {" "}&middot;{" "}
              <a href={wa} target="_blank" rel="noreferrer" className="font-medium text-primary">
                Chat WA
              </a>
            </>
          ) : order.customerWa ? (
            <> &middot; {order.customerWa}</>
          ) : null}
        </p>
        <p className="text-muted-foreground">
          {order.quantity}x &middot; Selling price {formatRupiah(order.hargaJual)} &middot; Estimated buying price {formatRupiah(order.estimateIdr)}
        </p>
        {untungBersih != null && (
          <p className={`font-semibold ${untungBersih < 0 ? "text-red-600" : "text-emerald-700"}`}>
            Estimated net profit: {formatRupiah(untungBersih)}
          </p>
        )}
        {order.specs && <p className="text-muted-foreground">Specifications: {order.specs}</p>}
        <p className="text-xs text-muted-foreground">
          Created {formatTanggal(order.createdAt)}
          {order.createdByName ? ` by ${order.createdByName}` : ""} &middot; Updated{" "}
          {formatTanggal(order.updatedAt)}
        </p>
      </section>

      <section className="space-y-1.5 rounded-xl border bg-card p-3">
        <h2 className="mb-1 text-sm font-bold">Money details</h2>
        <div className="flex justify-between text-sm">
          <span>Income ({order.quantity}x selling price)</span>
          <span>{order.hargaJual != null ? formatRupiah(order.hargaJual * order.quantity) : "-"}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span>Item cost ({order.quantity}x estimated buying price)</span>
          <span>{order.estimateIdr != null ? formatRupiah(order.estimateIdr * order.quantity) : "-"}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span>Forwarder fee</span>
          <span>{formatRupiah(order.biayaForwarder)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span>JNE fee</span>
          <span>{formatRupiah(order.biayaJne)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span>Unexpected costs</span>
          <span>{formatRupiah(order.biayaTakTerduga)}</span>
        </div>
        <div className="flex justify-between border-t pt-1.5 text-sm font-bold">
          <span>Estimated net profit</span>
          <span className={untungBersih != null && untungBersih < 0 ? "text-red-600" : "text-emerald-700"}>
            {untungBersih != null ? formatRupiah(untungBersih) : "-"}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          Empty costs count as Rp 0. Profit is only calculated once the selling price and estimated buying price are filled in.
        </p>
      </section>

      <section className="rounded-xl border bg-card p-3">
        <h2 className="mb-2 text-sm font-bold">Order progress</h2>
        <ol className="space-y-1">
          {CINA_STATUS_FLOW.map((s, idx) => {
            const done = currentIdx >= 0 && idx < currentIdx;
            const current = idx === currentIdx;
            return (
              <li key={s} className="flex items-center gap-2 text-sm">
                <span
                  className={cn(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                    current
                      ? "bg-primary text-primary-foreground"
                      : done
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {done ? "✓" : idx + 1}
                </span>
                <span className={current ? "font-semibold" : "text-muted-foreground"}>
                  {CINA_STATUS_META[s].label}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="space-y-1.5 rounded-xl border bg-card p-3">
        <h2 className="text-sm font-bold">Step {meta.label}: what to fill in</h2>
        <ul className="space-y-1">
          {stepGuide.map((item) => (
            <li key={item.label} className="flex items-start gap-2 text-sm">
              <span className={item.done ? "text-emerald-600" : "text-muted-foreground"}>
                {item.done === undefined ? "•" : item.done ? "✓" : "○"}
              </span>
              <span className={item.done ? "text-muted-foreground" : ""}>{item.label}</span>
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          You can still change the other fields below, but they are only needed when their step comes.
        </p>
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-3">
        <h2 className="text-sm font-bold">Update order</h2>
        <div className="space-y-1.5">
          <Label>Status</Label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as CinaStatus)}
            className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CINA_STATUS_META[s].label}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label>Selling price (Rp, per item)</Label>
          <Input
            value={hargaJual}
            onChange={(e) => setHargaJual(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in at the Quotation step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Estimated buying price (Rp, per item)</Label>
          <Input
            value={estimasiBeli}
            onChange={(e) => setEstimasiBeli(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Enter the actual price at the Bought in China step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Forwarder fee (Rp, total per order)</Label>
          <Input
            value={biayaForwarder}
            onChange={(e) => setBiayaForwarder(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in at the Shipped from China step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>JNE fee (Rp, total per order)</Label>
          <Input
            value={biayaJne}
            onChange={(e) => setBiayaJne(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in at the Sent by courier step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Unexpected costs (Rp, total per order)</Label>
          <Input
            value={biayaTakTerduga}
            onChange={(e) => setBiayaTakTerduga(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in any time there is a cost you did not expect.</p>
        </div>
        <div className="space-y-1.5">
          <Label>China / forwarder tracking number</Label>
          <Input
            value={chinaTracking}
            onChange={(e) => setChinaTracking(e.target.value)}
            placeholder="Tracking number from China"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in at the Shipped from China step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Domestic courier tracking number</Label>
          <Input
            value={domesticTracking}
            onChange={(e) => setDomesticTracking(e.target.value)}
            placeholder="Indonesian courier tracking number"
            className="h-11"
          />
          <p className="text-xs text-muted-foreground">Fill in at the Sent by courier step.</p>
        </div>
        <div className="space-y-1.5">
          <Label>Team notes</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Update for the team / customer"
            rows={4}
          />
        </div>
        {message && (
          <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>
        )}
        <Button onClick={handleSave} disabled={saving} className="h-12 w-full text-base">
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </section>

      {isAdmin && (
        <section className="space-y-3 rounded-xl border border-red-200 bg-card p-3">
          <h2 className="text-sm font-bold text-red-700">Delete order</h2>
          <p className="text-sm text-muted-foreground">
            Deleted orders cannot be restored. Order numbers are not reused.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" className="h-12 w-full text-base">
                Delete order
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete {order.orderId}?</AlertDialogTitle>
                <AlertDialogDescription>
                  Order {order.productName} for {order.customerName} will be deleted permanently and cannot be restored.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  disabled={deleting}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {deleting ? "Deleting…" : "Yes, delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </section>
      )}

      <Link href="/cina/pesanan" className="block text-center text-sm font-semibold text-primary">
        &larr; Back to the list
      </Link>
    </div>
  );
}
