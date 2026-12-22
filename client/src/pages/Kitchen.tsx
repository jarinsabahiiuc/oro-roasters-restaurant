import { useEffect, useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";

export default function Kitchen() {
  const orders = trpc.orders.list.useQuery({ limit: 100 }, { refetchInterval: 5000 });
  const update = trpc.orders.updateStatus.useMutation({ onSuccess: () => orders.refetch() });
  const [now, setNow] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const active = (orders.data ?? []).filter((o) => ["pending", "accepted", "preparing", "ready"].includes(o.status));

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Kitchen display</h1>
      <p className="mt-1 text-sm text-muted-foreground">Incoming orders refresh every 5 seconds.</p>
      {active.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-card p-12 text-center text-sm text-muted-foreground">No active orders right now. New orders will appear here automatically.</div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {active.map((o) => {
            const ageMin = now === 0 ? 0 : Math.floor((now - new Date(o.createdAt).getTime()) / 60000);
            return (
              <div key={o.id} className={`rounded-2xl border-2 bg-card p-4 ${ageMin > 20 ? "border-destructive" : ageMin > 10 ? "border-accent" : "border-border"}`}>
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-primary">{o.orderNumber}</p>
                  <span className="rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold">{o.status}</span>
                </div>
                <p className="text-xs text-muted-foreground">{o.tableNumber ? `Table ${o.tableNumber}` : "Direct website order"} · {ageMin} min ago</p>
                <p className="mt-2 text-sm font-semibold">{formatBDT(o.total)}</p>
                {o.specialInstructions && <p className="mt-2 rounded-lg bg-accent/10 p-2 text-xs">Note: {o.specialInstructions}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  {o.status === "pending" && <button onClick={() => update.mutate({ orderId: o.id, toStatus: "accepted" })} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Accept</button>}
                  {o.status === "accepted" && <button onClick={() => update.mutate({ orderId: o.id, toStatus: "preparing" })} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Start preparing</button>}
                  {o.status === "preparing" && <button onClick={() => update.mutate({ orderId: o.id, toStatus: "ready" })} className="rounded-full bg-accent px-3 py-1 text-xs font-semibold text-primary">Mark ready</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AdminLayout>
  );
}
