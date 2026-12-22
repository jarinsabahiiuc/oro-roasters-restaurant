import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminOffers() {
  const offers = trpc.admin.allOffers.useQuery();
  const save = trpc.admin.saveOffer.useMutation({ onSuccess: () => offers.refetch() });
  const del = trpc.admin.deleteOffer.useMutation({ onSuccess: () => offers.refetch() });
  const [form, setForm] = useState({ code: "", title: "", type: "percent" as "percent" | "fixed", value: "", minOrder: "" });
  const [err, setErr] = useState<string | null>(null);

  async function add() {
    setErr(null);
    try {
      await save.mutateAsync({ code: form.code.trim().toUpperCase(), title: form.title.trim(), discountType: form.type, discountValue: form.type === "percent" ? Number(form.value) : Math.round(Number(form.value) * 100), minOrder: Math.round((Number(form.minOrder) || 0) * 100) });
      setForm({ code: "", title: "", type: "percent", value: "", minOrder: "" });
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Offers &amp; discounts</h1>
      <div className="mt-5 grid gap-2 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Code (e.g. ORO10)" />
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Title" />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as "percent" | "fixed" })} className="rounded-md border border-input bg-card px-3 text-sm">
          <option value="percent">Percent off</option>
          <option value="fixed">Fixed off (BDT)</option>
        </select>
        <Input value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder={form.type === "percent" ? "% off" : "BDT off"} type="number" />
        <Input value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} placeholder="Min order (BDT)" type="number" />
        <Button onClick={() => { void add(); }} disabled={save.isPending}>Add offer</Button>
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <div className="mt-5 space-y-2">
        {(offers.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No offers yet. Create a discount code for your customers.</div>
        ) : (offers.data ?? []).map((o) => (
          <div key={o.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
            <div><p className="font-semibold text-primary">{o.code} · {o.title}</p><p className="text-xs text-muted-foreground">{o.discountType === "percent" ? `${o.discountValue}% off` : `৳${o.discountValue / 100} off`} · min order ৳{o.minOrder / 100} · {o.active ? "Active" : "Inactive"}</p></div>
            <div className="flex gap-2">
              <button onClick={() => save.mutate({ id: o.id, code: o.code, title: o.title, discountType: o.discountType as "percent" | "fixed", discountValue: o.discountValue, minOrder: o.minOrder, active: !o.active })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{o.active ? "Disable" : "Enable"}</button>
              <button onClick={() => del.mutate({ id: o.id })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold text-destructive">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
