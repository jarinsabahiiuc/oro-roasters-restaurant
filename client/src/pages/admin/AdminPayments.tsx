import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { useAuth } from "@/_core/useAuth";

export default function AdminPayments() {
  const { user } = useAuth();
  const pays = trpc.payments.list.useQuery();
  const refund = trpc.payments.refund.useMutation({ onSuccess: () => pays.refetch() });
  const verify = trpc.payments.verifyWallet.useMutation({ onSuccess: () => pays.refetch() });
  const reject = trpc.payments.rejectWallet.useMutation({ onSuccess: () => pays.refetch() });
  const [err, setErr] = useState<string | null>(null);

  async function doRefund(id: string) {
    const reason = window.prompt("Refund reason?");
    if (!reason) return;
    setErr(null);
    try {
      await refund.mutateAsync({ paymentId: id, reason });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Refund failed.");
    }
  }

  async function verifyWallet(id: string) {
    if (!window.confirm("Confirm that you have checked this transaction in the wallet provider account?")) return;
    setErr(null);
    try {
      await verify.mutateAsync({ paymentId: id });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment verification failed.");
    }
  }

  async function rejectWallet(id: string) {
    if (!window.confirm("Reject this submitted wallet transaction?")) return;
    const reason = window.prompt("Rejection reason (optional)") ?? undefined;
    setErr(null);
    try {
      await reject.mutateAsync({ paymentId: id, reason });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Payment rejection failed.");
    }
  }

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Payments</h1>
      <p className="mt-1 text-sm text-muted-foreground">Review wallet transaction references and verify payments only after checking the provider account. Customer submission alone does not confirm payment.</p>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <div className="mt-5 space-y-2">
        {(pays.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No payments recorded yet.</div>
        ) : (pays.data ?? []).map((p) => (
          <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4">
            <div className="min-w-0">
              <p className="font-semibold text-primary">
                {p.orderNumber ?? "—"}
                <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs">{p.status}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{p.provider} · Created {new Date(p.createdAt).toLocaleString()}</p>
              {p.providerTxnId && <p className="mt-1 break-all text-sm">Transaction ID: <strong>{p.providerTxnId}</strong></p>}
              {p.submittedAt && <p className="mt-1 text-xs text-muted-foreground">Submitted: {new Date(p.submittedAt).toLocaleString()}</p>}
              {p.verifiedAt && <p className="mt-1 text-xs text-muted-foreground">Verified: {new Date(p.verifiedAt).toLocaleString()}</p>}
              {p.status === "failed" && (() => {
                const payload = p.rawPayloadJson;
                const reason = payload && typeof payload === "object" && "rejectionReason" in payload
                  ? (payload as { rejectionReason?: unknown }).rejectionReason
                  : null;
                return typeof reason === "string" && reason
                  ? <p className="mt-1 text-xs text-muted-foreground">Rejection reason: {reason}</p>
                  : null;
              })()}
              {p.orderStatus && <p className="mt-1 text-xs text-muted-foreground">Order: {p.orderStatus} · Payment: {p.paymentStatus}</p>}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold">{formatBDT(p.amount)}</span>
              {(p.provider === "bkash" || p.provider === "nagad") && (p.status === "submitted" || p.status === "pending") && (
                <>
                  <button
                    onClick={() => { void verifyWallet(p.id); }}
                    disabled={verify.isPending || reject.isPending}
                    className="rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:opacity-50"
                  >
                    {verify.isPending ? "Verifying..." : "Verify payment"}
                  </button>
                  <button
                    onClick={() => { void rejectWallet(p.id); }}
                    disabled={verify.isPending || reject.isPending}
                    className="rounded-full border border-destructive px-3 py-1.5 text-xs font-semibold text-destructive disabled:opacity-50"
                  >
                    {reject.isPending ? "Rejecting..." : "Reject payment"}
                  </button>
                </>
              )}
              {user?.role === "super_admin" && p.status === "verified" && (
                <button
                  onClick={() => { void doRefund(p.id); }}
                  disabled={refund.isPending}
                  className="rounded-full border border-destructive px-3 py-1 text-xs font-semibold text-destructive disabled:opacity-50"
                >
                  Refund
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}