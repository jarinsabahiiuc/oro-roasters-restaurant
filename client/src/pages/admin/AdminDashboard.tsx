import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { Bell, ClipboardList, DollarSign } from "lucide-react";

export default function AdminDashboard() {
  const dash = trpc.admin.dashboard.useQuery(undefined, { refetchInterval: 10000 });
  const requests = trpc.orders.serviceRequests.useQuery(undefined, { refetchInterval: 10000 });
  const resolve = trpc.orders.resolveServiceRequest.useMutation({ onSuccess: () => { void requests.refetch(); } });
  const d = dash.data;

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Dashboard</h1>
      <p className="mt-1 text-sm text-muted-foreground">Today at a glance.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5">
          <DollarSign className="mb-2 h-5 w-5 text-accent" />
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Today's revenue</p>
          <p className="mt-1 text-2xl font-semibold text-primary">{formatBDT(d?.today.revenue ?? 0)}</p>
          <p className="text-xs text-muted-foreground">Paid: {formatBDT(d?.today.paidRevenue ?? 0)}</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <ClipboardList className="mb-2 h-5 w-5 text-accent" />
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Orders today</p>
          <p className="mt-1 text-2xl font-semibold text-primary">{d?.today.orderCount ?? 0}</p>
          <p className="text-xs text-muted-foreground">{d?.activeOrders ?? 0} active now</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <Bell className="mb-2 h-5 w-5 text-accent" />
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Open service requests</p>
          <p className="mt-1 text-2xl font-semibold text-primary">{d?.openRequests ?? 0}</p>
        </div>
      </div>

      <div className="mt-6">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold text-primary">Top items today</h2>
          {(d?.topItems ?? []).length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">No orders yet today. Top sellers will appear here.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {(d?.topItems ?? []).map((t) => (
                <li key={t.name} className="flex justify-between"><span>{t.name}</span><span className="font-semibold">{t.qty} sold</span></li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold text-primary">Service requests</h2>
        {(requests.data ?? []).length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">No open requests. Customers can call a waiter or request the bill from their order page.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {(requests.data ?? []).map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-sm">
                <span>
                  <span className="font-semibold">Table {r.tableNumber ?? "?"}</span>
                  {" — "}
                  {r.type === "call_waiter"
                    ? "Calling waiter"
                    : r.type === "request_bill"
                      ? "Requesting bill"
                      : r.type === "request_cancellation"
                        ? "Requesting cancellation"
                        : r.type}
                </span>
                {r.type === "request_cancellation" ? (
                  <div className="flex gap-2">
                    <button onClick={() => resolve.mutate({ id: r.id, decision: "approved" })} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Approve</button>
                    <button onClick={() => resolve.mutate({ id: r.id, decision: "rejected" })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">Reject</button>
                  </div>
                ) : (
                  <button onClick={() => resolve.mutate({ id: r.id })} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Resolve</button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </AdminLayout>
  );
}
