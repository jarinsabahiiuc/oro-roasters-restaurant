import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";

export default function AdminReports() {
  const [days, setDays] = useState(7);
  const report = trpc.admin.report.useQuery({ days });
  const logs = trpc.admin.auditLogs.useQuery({ limit: 30 });
  const r = report.data;
  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Sales &amp; financial reports</h1>
      <div className="mt-4 flex gap-2">
        {[7, 14, 30].map((d) => (
          <button key={d} onClick={() => setDays(d)} className={`rounded-full border px-3 py-1 text-xs font-medium ${days === d ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>Last {d} days</button>
        ))}
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold text-primary">Daily sales</h2>
          {(r?.daily ?? []).length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No sales in this period yet.</p> : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-xs uppercase text-muted-foreground"><th className="pb-2">Day</th><th>Orders</th><th className="text-right">Revenue</th></tr></thead>
              <tbody>{(r?.daily ?? []).map((d) => (
                <tr key={d.day} className="border-t border-border"><td className="py-1.5">{d.day}</td><td>{d.orderCount}</td><td className="text-right">{formatBDT(d.revenue)}</td></tr>
              ))}</tbody>
            </table>
          )}
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold text-primary">By payment method</h2>
          {(r?.byPayment ?? []).length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No payments in this period yet.</p> : (
            <ul className="mt-3 space-y-2 text-sm">{(r?.byPayment ?? []).map((p) => (
              <li key={p.method} className="flex justify-between"><span className="capitalize">{p.method} ({p.orderCount})</span><span className="font-semibold">{formatBDT(p.revenue)}</span></li>
            ))}</ul>
          )}
          <h2 className="mt-6 text-xl font-semibold text-primary">By status</h2>
          <ul className="mt-2 space-y-1 text-sm">{(r?.byStatus ?? []).map((s) => (
            <li key={s.status} className="flex justify-between"><span className="capitalize">{s.status}</span><span>{s.n}</span></li>
          ))}</ul>
        </div>
      </div>
      <div className="mt-6 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold text-primary">Audit log</h2>
        {(logs.data ?? []).length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No audit events yet.</p> : (
          <ul className="mt-3 space-y-1 text-xs">{(logs.data ?? []).map((l) => (
            <li key={l.id} className="flex justify-between border-b border-border py-1.5"><span>{l.action} · {l.entity} {l.entityId?.slice(0, 8)}</span><span className="text-muted-foreground">{l.userEmail ?? "system"} · {new Date(l.createdAt).toLocaleString()}</span></li>
          ))}</ul>
        )}
      </div>
    </AdminLayout>
  );
}
