import { useEffect, useState } from "react";
import QRCode from "qrcode";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { publicUrl } from "@/_core/public-url";
import { publicAppUrl } from "@/lib/public-app-url";

export default function AdminTables() {
  const tables = trpc.tables.list.useQuery();
  const create = trpc.tables.create.useMutation({ onSuccess: () => { void tables.refetch(); } });
  const update = trpc.tables.update.useMutation({ onSuccess: () => { void tables.refetch(); } });
  const regen = trpc.tables.regenerate.useMutation({ onSuccess: () => { void tables.refetch(); } });
  const [num, setNum] = useState("");
  const [label, setLabel] = useState("");
  const [qr, setQr] = useState<{ table: string; dataUrl: string; url: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [lanOrigin, setLanOrigin] = useState("");

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    void fetch("/__oro_lan_origin")
      .then((response) => response.ok ? response.json() as Promise<{ origin?: string }> : null)
      .then((data) => setLanOrigin(typeof data?.origin === "string" ? data.origin : ""))
      .catch(() => setLanOrigin(""));
  }, []);

  function qrBaseUrl() {
    return import.meta.env.DEV
      ? lanOrigin || window.location.origin
      : import.meta.env.VITE_PUBLIC_APP_URL;
  }

  async function showQr(tableNumber: string, token: string) {
    const url = publicAppUrl(qrBaseUrl(), publicUrl(`/t/${token}`), `/t/${token}`);
    const dataUrl = await QRCode.toDataURL(url, { width: 360, margin: 2, color: { dark: "#10283D", light: "#F5F0E5" } });
    setQr({ table: tableNumber, dataUrl, url });
  }

  async function showSharedQr() {
    const url = publicAppUrl(qrBaseUrl(), publicUrl("/qr"), "/qr");
    const dataUrl = await QRCode.toDataURL(url, { width: 480, margin: 3, errorCorrectionLevel: "H", color: { dark: "#10283D", light: "#FFFFFF" } });
    setQr({ table: "All tables", dataUrl, url });
  }

  async function add() {
    setErr(null);
    if (!num.trim()) return;
    try {
      await create.mutateAsync({ tableNumber: num.trim(), label: label.trim() || undefined });
      setNum(""); setLabel("");
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Tables &amp; QR codes</h1>
      <p className="mt-1 text-sm text-muted-foreground">Generate one shared restaurant QR for customers to select their table, or use individual table QR codes for direct table entry.</p>
      <div className="mt-5 rounded-2xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-primary">Shared restaurant QR</h2>
            <p className="mt-1 text-xs text-muted-foreground">One code for all tables. Customers choose their table after scanning.</p>
          </div>
          <Button onClick={() => { void showSharedQr().catch((e) => setErr(e instanceof Error ? e.message : "Could not generate QR")); }}>
            Generate shared QR
          </Button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Input value={num} onChange={(e) => setNum(e.target.value)} placeholder="Table number (e.g. 01)" className="w-44" />
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label (optional)" className="w-44" />
        <Button onClick={() => { void add(); }} disabled={create.isPending}>Add table</Button>
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
      <div className="mt-5 space-y-2">
        {tables.isLoading ? <p className="text-muted-foreground">Loading…</p> : (tables.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No tables yet. Add your first table to generate its QR code.</div>
        ) : (tables.data ?? []).map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
            <div>
              <p className="font-semibold text-primary">Table {t.tableNumber} {t.label ? `· ${t.label}` : ""}</p>
              <p className="text-xs text-muted-foreground">{t.active ? "Active" : "Deactivated"} · token {t.qrToken.slice(0, 10)}…</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => { void showQr(t.tableNumber, t.qrToken); }} className="rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground">Show QR</button>
              <button onClick={() => update.mutate({ id: t.id, active: !t.active })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{t.active ? "Deactivate" : "Activate"}</button>
              <button onClick={() => regen.mutate({ id: t.id })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">Regenerate</button>
            </div>
          </div>
        ))}
      </div>
      {qr && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setQr(null)}>
          <div className="rounded-2xl bg-card p-6 text-center" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-semibold text-primary">{qr.table === "All tables" ? "ORO Roasters ? Shared QR" : `Table ${qr.table}`}</h2>
            <img src={qr.dataUrl} alt={qr.table === "All tables" ? "Shared ORO Roasters restaurant QR code" : `QR for table ${qr.table}`} className="mx-auto mt-3 h-64 w-64" />
            <p className="mt-2 max-w-xs break-all text-xs text-muted-foreground">{qr.url}</p>
            <div className="mt-4 flex gap-2">
              <a href={qr.dataUrl} download={qr.table === "All tables" ? "oro-shared-restaurant-qr.png" : `oro-table-${qr.table}.png`} className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Download PNG</a>
              <button onClick={() => window.print()} className="rounded-full border border-border px-4 py-2 text-sm font-semibold">Print</button>
              <button onClick={() => setQr(null)} className="rounded-full border border-border px-4 py-2 text-sm font-semibold">Close</button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
