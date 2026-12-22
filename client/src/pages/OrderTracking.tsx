import { useState } from "react";
import { Link, useRoute } from "wouter";
import { CheckCircle2, Bell, Receipt } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { getTableSession } from "@/lib/cart";
import { Button } from "@/components/ui/button";

const STEPS = ["pending", "accepted", "preparing", "ready", "served"] as const;
const LABELS: Record<string, string> = { pending: "Order received", accepted: "Accepted", preparing: "Preparing", ready: "Ready", served: "Served", cancelled: "Cancelled" };

export default function OrderTracking() {
  const [, params] = useRoute("/order/:orderNumber");
  const orderNumber = params?.orderNumber ?? "";
  const [accessToken] = useState(() => sessionStorage.getItem(`oro_payment_access_${orderNumber}`) ?? "");
  const hasValidAccessTokenShape = accessToken.length >= 32 && accessToken.length <= 128;
  const order = trpc.orders.track.useQuery(
    { orderNumber, accessToken },
    { enabled: Boolean(orderNumber && hasValidAccessTokenShape), refetchInterval: 5000 }
  );
  const walletConfig = trpc.payments.walletConfig.useQuery();
  const submitWallet = trpc.payments.submitWalletTransaction.useMutation({
    onSuccess: () => {
      setWalletError(null);
      void order.refetch();
    },
  });
  const table = getTableSession();
  const serviceReq = trpc.orders.serviceRequest.useMutation();
  const feedback = trpc.orders.feedback.useMutation();
  const [sent, setSent] = useState<string | null>(null);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [fbSent, setFbSent] = useState(false);
  const [transactionId, setTransactionId] = useState("");
  const [walletError, setWalletError] = useState<string | null>(null);

  if (!hasValidAccessTokenShape) return <SiteLayout><div className="p-10 text-center"><p className="font-medium">Order access is unavailable in this browser session.</p><p className="mt-2 text-sm text-muted-foreground">Please reopen the order confirmation on the device and browser used to place this order.</p><Link to="/menu" className="mt-4 inline-block underline">Back to menu</Link></div></SiteLayout>;  if (order.isLoading) return <SiteLayout><div className="p-10 text-muted-foreground">Loading order…</div></SiteLayout>;
  if (!order.data) return <SiteLayout><div className="p-10">Order not found. <Link to="/menu" className="underline">Back to menu</Link></div></SiteLayout>;

  const o = order.data;
  const currentIdx = STEPS.indexOf(o.status as (typeof STEPS)[number]);

  async function request(type: "call_waiter" | "request_bill" | "request_cancellation") {
    if (!table) return;
    await serviceReq.mutateAsync({ qrToken: table.token, type, orderId: o.id });
    setSent(
      type === "call_waiter"
        ? "A waiter has been notified."
        : type === "request_bill"
          ? "Your bill request has been sent."
          : "Your cancellation request has been sent.",
    );
    setTimeout(() => setSent(null), 4000);
  }

  async function submitWalletPayment() {
    if (!accessToken || !transactionId.trim()) return;
    setWalletError(null);
    try {
      await submitWallet.mutateAsync({
        orderNumber,
        accessToken,
        transactionId: transactionId.trim(),
      });
      setTransactionId("");
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : "Could not submit the transaction reference.");
    }
  }
  async function submitFeedback() {
    if (!rating) return;
    await feedback.mutateAsync({ orderId: o.id, rating, comment: comment.trim() || undefined });
    setFbSent(true);
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-2xl px-4 py-10">
        <div className="rounded-2xl border border-border bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-accent" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Order {o.orderNumber}</p>
          <h1 className="mt-1 text-3xl font-semibold text-primary">{LABELS[o.status] ?? o.status}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{o.tableNumber ? `Table ${o.tableNumber}` : "Direct website order"}</p>
        </div>

        {o.status !== "cancelled" && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center justify-between">
              {STEPS.map((s, i) => (
                <div key={s} className="flex flex-1 flex-col items-center text-center">
                  <div className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold ${i <= currentIdx ? "bg-primary text-accent" : "bg-secondary text-muted-foreground"}`}>
                    {i < currentIdx ? "✓" : i + 1}
                  </div>
                  <span className={`mt-1 text-[11px] ${i <= currentIdx ? "font-semibold text-primary" : "text-muted-foreground"}`}>{LABELS[s]}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Status updates automatically every few seconds.</p>
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold text-primary">Your items</h2>
          <div className="mt-3 space-y-2 text-sm">
            {o.items.map((it) => (
              <div key={it.id} className="flex justify-between gap-3">
                <div>
                  <p className="font-medium">{it.quantity} × {it.nameSnapshot}</p>
                  {(it.sizeLabel || (it.addonsJson && it.addonsJson.length > 0)) && (
                    <p className="text-xs text-muted-foreground">{[it.sizeLabel, ...(it.addonsJson ?? []).map((a) => a.name)].filter(Boolean).join(" · ")}</p>
                  )}
                  {it.instructions && <p className="text-xs italic text-muted-foreground">“{it.instructions}”</p>}
                </div>
                <span>{formatBDT(it.lineTotal)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatBDT(o.subtotal)}</span></div>
            {o.discountAmount > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Discount</span><span>−{formatBDT(o.discountAmount)}</span></div>}
            <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>{formatBDT(o.taxAmount)}</span></div>
            {o.serviceCharge > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Service charge</span><span>{formatBDT(o.serviceCharge)}</span></div>}
            <div className="flex justify-between border-t border-border pt-2 text-base font-semibold text-primary"><span>Total</span><span>{formatBDT(o.total)}</span></div>
            <p className="text-xs text-muted-foreground">Payment: {o.paymentMethod} · {o.paymentStatus}</p>
          </div>
        </div>

        {(o.paymentMethod === "bkash" || o.paymentMethod === "nagad") && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-xl font-semibold text-primary">Wallet payment</h2>
            {o.walletPaymentStatus === "verified" ? (
              <p className="mt-2 text-sm font-medium text-primary">Payment verified. Thank you.</p>
            ) : o.walletPaymentStatus === "submitted" || o.walletPaymentStatus === "pending" ? (
              <p className="mt-2 text-sm text-muted-foreground">Your transaction reference has been submitted and is awaiting staff verification. Please do not submit another payment.</p>
            ) : o.walletPaymentStatus === "failed" ? (
              <p className="mt-2 text-sm font-medium text-destructive">
                The submitted wallet payment was rejected by staff.{o.walletRejectionReason ? ` Reason: ${o.walletRejectionReason}` : " Please contact the restaurant."}
              </p>
            ) : (
              <>
                <p className="mt-2 text-sm text-muted-foreground">Send exactly <strong>{formatBDT(o.total)}</strong> using {o.paymentMethod === "bkash" ? "bKash" : "Nagad"}.</p>
                {(() => {
                  const receiver = o.paymentMethod === "bkash"
                    ? walletConfig.data?.bkash
                    : walletConfig.data?.nagad;
                  return receiver?.configured && receiver.receiverNumber ? (
                    <>
                      <p className="mt-2 rounded-xl bg-secondary p-3 text-sm">Receiver number: <strong>{receiver.receiverNumber}</strong></p>
                      <label className="mt-4 block text-sm font-medium" htmlFor="wallet-transaction-id">Transaction ID</label>
                      <input
                        id="wallet-transaction-id"
                        value={transactionId}
                        onChange={(e) => setTransactionId(e.target.value.toUpperCase())}
                        maxLength={40}
                        autoComplete="off"
                        placeholder="Enter transaction ID"
                        className="mt-1 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm"
                      />
                      {walletError && <p className="mt-2 text-sm text-destructive">{walletError}</p>}
                      <Button className="mt-3 w-full" onClick={() => { void submitWalletPayment(); }} disabled={!transactionId.trim() || submitWallet.isPending}>
                        {submitWallet.isPending ? "Submitting..." : "Submit transaction ID"}
                      </Button>
                      <p className="mt-2 text-xs text-muted-foreground">Submitting an ID does not confirm payment. Restaurant staff will verify it.</p>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">This wallet payment method is not currently configured. Please contact restaurant staff.</p>
                  );
                })()}
              </>
            )}
          </div>
        )}
        {table && o.status !== "cancelled" && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Button variant="outline" onClick={() => { void request("call_waiter"); }} disabled={serviceReq.isPending}><Bell className="mr-2 h-4 w-4" /> Call waiter</Button>
            <Button variant="outline" onClick={() => { void request("request_bill"); }} disabled={serviceReq.isPending}><Receipt className="mr-2 h-4 w-4" /> Request bill</Button>
            {["pending", "accepted"].includes(o.status) && (
              <Button variant="outline" onClick={() => { void request("request_cancellation"); }} disabled={serviceReq.isPending}>Request cancellation</Button>
            )}
          </div>
        )}
        {sent && <p className="mt-3 text-center text-sm font-medium text-primary">{sent}</p>}
        {o.cancellationRequestStatus === "approved" && (
          <p className="mt-3 text-center text-sm font-medium text-primary">Your cancellation request was approved.</p>
        )}
        {o.cancellationRequestStatus === "rejected" && (
          <p className="mt-3 text-center text-sm font-medium text-destructive">Your cancellation request was rejected.</p>
        )}

        {o.status === "served" && !fbSent && (
          <div className="mt-6 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-xl font-semibold text-primary">How was your visit?</h2>
            <div className="mt-3 flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setRating(n)} className={`h-10 w-10 rounded-full border text-sm font-semibold ${rating >= n ? "border-accent bg-accent text-primary" : "border-border"}`}>{n}</button>
              ))}
            </div>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={2} maxLength={500} placeholder="Any comments?" className="mt-3 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm" />
            <Button className="mt-3" onClick={() => { void submitFeedback(); }} disabled={!rating || feedback.isPending}>Submit feedback</Button>
          </div>
        )}
        {fbSent && <p className="mt-4 text-center text-sm font-medium text-primary">Thank you for your feedback!</p>}

        <div className="mt-8 text-center">
          <Link to="/menu" className="text-sm font-semibold text-primary underline">Order more</Link>
        </div>
      </div>
    </SiteLayout>
  );
}

