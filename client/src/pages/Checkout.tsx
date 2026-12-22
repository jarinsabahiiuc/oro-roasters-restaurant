import { useState } from "react";

type CheckoutAttemptRecord = {
  signature: string;
  key: string;
  paymentAccessToken: string;
  customerName: string;
  customerPhone: string;
  offerCode: string;
  specialInstructions: string;
};

const CHECKOUT_ATTEMPT_STORAGE_KEY = "oro_checkout_attempt_v1";

function readCheckoutAttempt(): CheckoutAttemptRecord | null {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_ATTEMPT_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as CheckoutAttemptRecord;
    if (
      typeof value.signature !== "string" ||
      typeof value.key !== "string" ||
      typeof value.paymentAccessToken !== "string" ||
      value.paymentAccessToken.length < 32 ||
      value.paymentAccessToken.length > 128 ||
      typeof value.customerName !== "string" ||
      typeof value.customerPhone !== "string" ||
      typeof value.offerCode !== "string" ||
      typeof value.specialInstructions !== "string"
    ) return null;
    return value;
  } catch {
    return null;
  }
}

function randomHex(byteLength: number) {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(byteLength);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return Array.from({ length: byteLength }, () => Math.floor(Math.random() * 256).toString(16).padStart(2, "0")).join("");
}

function randomUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const hex = randomHex(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${((parseInt(hex.slice(16, 18), 16) & 0x3f) | 0x80).toString(16).padStart(2, "0")}${hex.slice(18, 20)}-${hex.slice(20)}`;
}

function randomPaymentAccessToken() {
  return randomHex(32).slice(0, 64);
}

import { Link, useLocation } from "wouter";
import SiteLayout from "@/components/SiteLayout";
import { useCart, getTableSession } from "@/lib/cart";
import { formatBDT } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { trpc } from "@/_core/trpc";

export default function Checkout() {
  const { lines, subtotal, clear } = useCart();
  const table = getTableSession();
  const [, navigate] = useLocation();
  const settings = trpc.catalog.settings.useQuery();
  const gateway = trpc.payments.gatewayStatus.useQuery();
  const walletConfig = trpc.payments.walletConfig.useQuery();
  const create = trpc.orders.create.useMutation();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [method, setMethod] = useState<"counter" | "online" | "bkash" | "nagad" | "card">("counter");
  const [offerCode, setOfferCode] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const taxPct = settings.data?.taxPercent ?? 5;
  const svcPct = settings.data?.serviceChargePercent ?? 0;
  const tax = Math.round((subtotal * taxPct) / 100);
  const svc = Math.round((subtotal * svcPct) / 100);

  if (lines.length === 0) {
    return (
      <SiteLayout>
        <div className="mx-auto max-w-md px-4 py-16 text-center">
          <h1 className="text-3xl font-semibold text-primary">Your cart is empty</h1>
          <Button asChild className="mt-6"><Link to="/menu">Browse menu</Link></Button>
        </div>
      </SiteLayout>
    );
  }

  async function onSubmit() {
    setError(null);
    if (!name.trim()) {
      setError("Your name is required.");
      return;
    }
    const normalizedPhone = phone.trim().replace(/[\s-]/g, "");
    if (!/^(?:01[3-9]\d{8}|\+8801[3-9]\d{8})$/.test(normalizedPhone)) {
      setError("Enter a valid Bangladesh phone number.");
      return;
    }
    setBusy(true);
    try {
      const payload = {
        qrToken: table?.token,
        lines: lines.map((l) => ({
          menuItemId: l.menuItemId,
          sizeId: l.sizeId ?? null,
          addonIds: l.addonIds,
          quantity: l.quantity,
          instructions: l.instructions,
        })),
        customerName: name.trim(),
        customerPhone: normalizedPhone,
        paymentMethod: method,
        offerCode: offerCode.trim() || undefined,
        specialInstructions: notes.trim() || undefined,
      };

      const signature = JSON.stringify(payload);
      const previousAttempt = readCheckoutAttempt();
      const sameAttempt = previousAttempt?.signature === signature;
      const checkoutAttemptKey = sameAttempt
        ? previousAttempt.key
        : randomUuid();
      const paymentAccessToken = sameAttempt
        ? previousAttempt.paymentAccessToken
        : randomPaymentAccessToken();

      sessionStorage.setItem(
        CHECKOUT_ATTEMPT_STORAGE_KEY,
        JSON.stringify({
          signature,
          key: checkoutAttemptKey,
          paymentAccessToken,
          customerName: name,
          customerPhone: phone,
          offerCode,
          specialInstructions: notes,
        } satisfies CheckoutAttemptRecord),
      );

      const res = await create.mutateAsync({
        ...payload,
        checkoutAttemptKey,
        paymentAccessToken,
      });

      sessionStorage.setItem(
        `oro_payment_access_${res.orderNumber}`,
        paymentAccessToken,
      );

      const completedAttempt = readCheckoutAttempt();
      if (completedAttempt?.key === checkoutAttemptKey) {
        sessionStorage.removeItem(CHECKOUT_ATTEMPT_STORAGE_KEY);
      }

      clear();
      navigate(`/order/${res.orderNumber}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not place order");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Checkout</p>
        <h1 className="mt-1 text-4xl font-semibold text-primary">Confirm your order</h1>
        <div className="gold-rule my-6 max-w-xs" />
        {table ? (
          <div className="mb-5 rounded-2xl border border-accent/40 bg-accent/10 p-4 text-sm">
            Ordering for <span className="font-semibold text-primary">Table {table.tableNumber}</span>
          </div>
        ) : (
          <div className="mb-5 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
            Direct website order — no table selected
          </div>
        )}

        <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="name">Your name</Label><Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required /></div>
            <div className="space-y-1.5"><Label htmlFor="phone">Customer phone number</Label><Input id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} required /></div>
          </div>
          <div className="space-y-1.5"><Label htmlFor="offer">Offer code (optional)</Label><Input id="offer" value={offerCode} onChange={(e) => setOfferCode(e.target.value.toUpperCase())} maxLength={40} /></div>
          <div className="space-y-1.5"><Label htmlFor="notes">Order notes (optional)</Label><textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} rows={2} className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm" /></div>

          <div>
            <p className="mb-2 text-sm font-semibold text-primary">Payment method</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setMethod("counter")} className={`rounded-xl border p-3 text-left text-sm ${method === "counter" ? "border-primary bg-primary/5" : "border-border"}`}>
                <p className="font-semibold">Pay at counter</p>
                <p className="text-xs text-muted-foreground">Pay when you finish your meal</p>
              </button>
              {(["online", "bkash", "nagad", "card"] as const).map((m) => {
                const configured = m === "bkash"
                  ? Boolean(walletConfig.data?.bkash.configured)
                  : m === "nagad"
                    ? Boolean(walletConfig.data?.nagad.configured)
                    : false;
                const enabled = configured && (m === "bkash" || m === "nagad");
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={!enabled}
                    onClick={() => setMethod(m)}
                    className={`rounded-xl border p-3 text-left text-sm ${enabled ? (method === m ? "border-primary bg-primary/5" : "border-border") : "cursor-not-allowed border-border opacity-60"}`}
                  >
                    <p className="font-semibold capitalize">{m === "online" ? "Online payment" : m}</p>
                    <p className="text-xs text-muted-foreground">{enabled ? "Pay using your wallet" : "Not configured yet"}</p>
                  </button>
                );
              })}
            </div>
            {gateway.data && !gateway.data.configured && (
              <p className="mt-2 text-xs text-muted-foreground">{gateway.data.message}</p>
            )}
          </div>

          <div className="space-y-1.5 border-t border-border pt-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatBDT(subtotal)}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Tax ({taxPct}%)</span><span>{formatBDT(tax)}</span></div>
            {svcPct > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Service charge ({svcPct}%)</span><span>{formatBDT(svc)}</span></div>}
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-primary"><span>Total</span><span>{formatBDT(subtotal + tax + svc)}</span></div>
            <p className="text-xs text-muted-foreground">Final total is recalculated on the server, including any offer discount.</p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button size="lg" className="w-full" onClick={() => { void onSubmit(); }} disabled={busy}>{busy ? "Placing order…" : "Place order"}</Button>
        </div>
      </div>
    </SiteLayout>
  );
}

