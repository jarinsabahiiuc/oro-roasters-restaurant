import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";

export default function AdminCustomers() {
  const customers = trpc.admin.customers.useQuery();
  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Customers</h1>
      <p className="mt-1 text-sm text-muted-foreground">Guests who left a phone number at checkout.</p>
      <div className="mt-5 space-y-2">
        {(customers.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No customers yet. They appear here when guests provide a phone number.</div>
        ) : (customers.data ?? []).map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
            <div><p className="font-semibold text-primary">{c.name ?? "Guest"}</p><p className="text-xs text-muted-foreground">{c.phone}</p></div>
            <div className="text-right text-sm"><p className="font-semibold">{c.orderCount} orders</p><p className="text-xs text-muted-foreground">{formatBDT(c.totalSpent)}</p></div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
