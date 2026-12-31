"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createCinaOrder } from "@/lib/cina-service";
import { type CinaStatus } from "@/lib/cina";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function CinaPesananBaruPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [customerName, setCustomerName] = useState("");
  const [customerWa, setCustomerWa] = useState("");
  const [productName, setProductName] = useState("");
  const [productLink, setProductLink] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [specs, setSpecs] = useState("");
  const [estimateIdr, setEstimateIdr] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [biayaForwarder, setBiayaForwarder] = useState("");
  const [biayaJne, setBiayaJne] = useState("");
  const [biayaTakTerduga, setBiayaTakTerduga] = useState("");
  const [statusAwal, setStatusAwal] = useState<CinaStatus>("inquiry");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!customerName.trim() || !productName.trim()) {
      setError("Customer name and product name are required.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const created = await createCinaOrder({
        customerName: customerName.trim(),
        customerWa: customerWa.trim(),
        productName: productName.trim(),
        productLink: productLink.trim(),
        quantity: Math.max(1, Number.parseInt(quantity, 10) || 1),
        specs: specs.trim(),
        estimateIdr: estimateIdr.trim() ? Number(estimateIdr.replace(/[^0-9]/g, "")) || null : null,
        hargaJual: hargaJual.trim() ? Number(hargaJual.replace(/[^0-9]/g, "")) || null : null,
        biayaForwarder: biayaForwarder.trim() ? Number(biayaForwarder.replace(/[^0-9]/g, "")) || null : null,
        biayaJne: biayaJne.trim() ? Number(biayaJne.replace(/[^0-9]/g, "")) || null : null,
        biayaTakTerduga: biayaTakTerduga.trim() ? Number(biayaTakTerduga.replace(/[^0-9]/g, "")) || null : null,
        initialStatus: statusAwal,
        notes: notes.trim(),
        createdBy: user?.id,
        createdByName: user?.name,
      });
      router.push(`/cina/pesanan/${created.id}`);
    } catch (cause) {
      console.error("Could not create the China order", cause);
      setError("Could not save the order. Check your connection and try again.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <h1 className="text-base font-bold">New order</h1>
        <p className="text-xs text-muted-foreground">
          Choose the starting status. If the customer orders and pays right away, choose Paid (step 4).
        </p>
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <Field label="Customer name *">
        <Input
          value={customerName}
          onChange={(e) => setCustomerName(e.target.value)}
          placeholder="Customer name"
          className="h-11"
        />
      </Field>
      <Field label="Customer WhatsApp">
        <Input
          value={customerWa}
          onChange={(e) => setCustomerWa(e.target.value)}
          placeholder="08xxxxxxxxxx"
          inputMode="tel"
          className="h-11"
        />
      </Field>
      <Field label="Product name *">
        <Input
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          placeholder="Product name from the Chinese website"
          className="h-11"
        />
      </Field>
      <Field label="Product link">
        <Input
          value={productLink}
          onChange={(e) => setProductLink(e.target.value)}
          placeholder="https://…"
          inputMode="url"
          className="h-11"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity">
          <Input
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            inputMode="numeric"
            className="h-11"
          />
        </Field>
        <Field label="Selling price (Rp)" hint="What the customer pays, per item">
          <Input
            value={hargaJual}
            onChange={(e) => setHargaJual(e.target.value)}
            inputMode="numeric"
            placeholder="Optional"
            className="h-11"
          />
        </Field>
      </div>
      <Field label="Estimated buying price (Rp)" hint="Expected buying price in China, per item">
        <Input
          value={estimateIdr}
          onChange={(e) => setEstimateIdr(e.target.value)}
          inputMode="numeric"
          placeholder="Optional"
          className="h-11"
        />
      </Field>
      <p className="pt-1 text-sm font-bold">Fees and shipping (optional, can be filled in later)</p>
      <Field label="Forwarder fee (Rp)" hint="Shipping from China to Indonesia, total per order">
        <Input
          value={biayaForwarder}
          onChange={(e) => setBiayaForwarder(e.target.value)}
          inputMode="numeric"
          placeholder="Optional"
          className="h-11"
        />
      </Field>
      <Field label="JNE fee (Rp)" hint="Domestic shipping, total per order">
        <Input
          value={biayaJne}
          onChange={(e) => setBiayaJne(e.target.value)}
          inputMode="numeric"
          placeholder="Optional"
          className="h-11"
        />
      </Field>
      <Field label="Unexpected costs (Rp)" hint="Other costs you did not expect, total per order">
        <Input
          value={biayaTakTerduga}
          onChange={(e) => setBiayaTakTerduga(e.target.value)}
          inputMode="numeric"
          placeholder="Optional"
          className="h-11"
        />
      </Field>
      <Field label="Specifications">
        <Textarea
          value={specs}
          onChange={(e) => setSpecs(e.target.value)}
          placeholder="Colour, size, variant, etc."
          rows={3}
        />
      </Field>
      <Field label="Notes">
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Internal team notes"
          rows={3}
        />
      </Field>

      <Field label="Starting status" hint="If the customer orders and pays right away, choose Paid (step 4).">
        <select
          value={statusAwal}
          onChange={(e) => setStatusAwal(e.target.value as CinaStatus)}
          className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
        >
          <option value="inquiry">Inquiry</option>
          <option value="quotation">Quotation</option>
          <option value="menunggu_pembayaran">Awaiting payment</option>
          <option value="dibayar">Paid</option>
        </select>
      </Field>

      <Button type="submit" disabled={saving} className="h-12 w-full text-base">
        {saving ? "Saving…" : "Create order"}
      </Button>
    </form>
  );
}
