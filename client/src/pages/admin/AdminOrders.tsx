import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { useAuth } from "@/_core/useAuth";
import { mergeUniqueOrdersById } from "@shared/order-status-history";

const NEXT: Record<string, { to: string; label: string }[]> = {
  pending: [{ to: "accepted", label: "Accept" }, { to: "cancelled", label: "Cancel" }],
  accepted: [{ to: "preparing", label: "Start preparing" }, { to: "cancelled", label: "Cancel" }],
  preparing: [{ to: "ready", label: "Mark ready" }, { to: "cancelled", label: "Cancel" }],
  ready: [{ to: "served", label: "Mark served" }],
};

export default function AdminOrders() {
  const { user } = useAuth();
  const [status, setStatus] = useState<string | undefined>(undefined);
  const history = trpc.orders.history.useInfiniteQuery(
    { status, limit: 50 },
    {
      initialCursor: undefined,
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
      refetchInterval: 8000,
    },
  );
  const allOrders = history.data?.pages.flatMap((page) => page.orders) ?? [];
  const loadedOrders = mergeUniqueOrdersById(allOrders);
  const update = trpc.orders.updateStatus.useMutation({ onSuccess: () => { void history.refetch(); } });
  const pay = trpc.payments.markCounterPaid.useMutation({ onSuccess: () => { void history.refetch(); } });
  const [err, setErr] = useState<string | null>(null);

  function selectStatus(nextStatus: string | undefined) {
    setStatus(nextStatus);
  }

  async function act(orderId: string, to: string) {
    setErr(null);
    try {
      await update.mutateAsync({ orderId, toStatus: to as never, cancelReason: to === "cancelled" ? "Cancelled by staff" : undefined });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Orders</h1>
      <div className="mt-4 flex flex-wrap gap-2">
        {[undefined, "pending", "accepted", "preparing", "ready", "served", "cancelled"].map((s) => (
          <button key={s ?? "all"} onClick={() => selectStatus(s)} className={`rounded-full border px-3 py-1 text-xs font-medium ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{s ?? "All"}</button>
        ))}
      </div>
      {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
      {history.error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {history.error.message || "Could not load order history."}
        </p>
      )}
      <div className="mt-5 space-y-3">
        {history.isLoading ? <p className="text-muted-foreground">Loading...</p> : history.isError ? null : loadedOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No orders in this view yet.</div>
        ) : loadedOrders.map((o) => (
          <div key={o.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-primary">{o.orderNumber} <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-xs font-medium">{o.status}</span></p>
                <p className="text-xs text-muted-foreground">{o.tableNumber ? `Table ${o.tableNumber}` : "Direct website order"} · {new Date(o.createdAt).toLocaleString()} · {o.customerName ?? "Guest"} {o.customerPhone ?? ""}</p>
                {status ? (
                  o.statusHistory
                    .filter((entry) => entry.toStatus === status)
                    .slice(-1)
                    .map((entry) => (
                      <p key={entry.id} className="mt-1 text-xs text-muted-foreground">Reached {status}: {new Date(entry.createdAt).toLocaleString()}</p>
                    ))
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Status timestamps: {o.statusHistory.map((entry) => `${entry.toStatus} ${new Date(entry.createdAt).toLocaleString()}`).join(" · ") || "No history recorded"}
                  </p>
                )}
              </div>
              <div className="text-right">
                <p className="font-semibold">{formatBDT(o.total)}</p>
                <p className="text-xs text-muted-foreground">{o.paymentMethod} · {o.paymentStatus}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {(NEXT[o.status] ?? []).filter((n) => !(user?.role === "kitchen" && n.to === "cancelled")).map((n) => (
                <button key={n.to} onClick={() => { void act(o.id, n.to); }} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">{n.label}</button>
              ))}
              {o.paymentStatus !== "paid" && o.status !== "cancelled" && (
                <button onClick={() => pay.mutate({ orderId: o.id })} className="rounded-full border border-accent px-3 py-1 text-xs font-semibold text-primary">Mark paid at counter</button>
              )}
            </div>
          </div>
        ))}
      </div>
      {history.hasNextPage && (
        <button
          onClick={() => { void history.fetchNextPage(); }}
          disabled={history.isFetchingNextPage}
          className="mt-5 rounded-full border border-border px-4 py-2 text-sm font-semibold disabled:opacity-50"
        >
          Load older orders
        </button>
      )}
    </AdminLayout>
  );
}
