import { useMemo, useRef, useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { uploadImage } from "@/lib/upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowDown, ArrowUp, Pencil, Star, Trash2, Upload, X } from "lucide-react";

const CATEGORIES = [
  "Signature Dishes", "Chicken & Platters", "Pasta & Seafood", "Desserts & Cakes",
  "Coffee", "Cold Drinks", "Restaurant Ambience", "Special Events",
];

type Shot = {
  id: string; title: string; imageUrl: string; caption: string | null; category: string;
  isFeatured: boolean; sourceUrl: string | null; sortOrder: number; active: boolean;
};

export default function AdminGallery() {
  const gallery = trpc.admin.gallery.useQuery();
  const uploadMut = trpc.files.uploadImage.useMutation();
  const save = trpc.admin.saveGalleryImage.useMutation();
  const del = trpc.admin.deleteGalleryImage.useMutation();
  const reorder = trpc.admin.reorderGallery.useMutation();
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploadCat, setUploadCat] = useState(CATEGORIES[0]);
  const [filter, setFilter] = useState<string>("all");
  const [editing, setEditing] = useState<Shot | null>(null);
  const [editForm, setEditForm] = useState({ title: "", caption: "", category: CATEGORIES[0], sourceUrl: "" });
  const fileRef = useRef<HTMLInputElement>(null);

  const rows = useMemo(() => (gallery.data ?? []) as Shot[], [gallery.data]);
  const filtered = useMemo(() => (filter === "all" ? rows : rows.filter((r) => r.category === filter)), [rows, filter]);

  async function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!picked.length) return;
    setErr(null); setBusy(true);
    let ok = 0;
    try {
      for (const file of picked) {
        try {
          const url = await uploadImage(file, { upload: (i) => uploadMut.mutateAsync(i) });
          const title = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 100) || "ORO photo";
          await save.mutateAsync({ title, imageUrl: url, category: uploadCat, active: true });
          ok++;
        } catch (ex) {
          setErr(`${file.name}: ${ex instanceof Error ? ex.message : "upload failed"}`);
        }
      }
      await gallery.refetch();
    } finally { setBusy(false); }
    if (ok) setErr(null);
  }

  async function move(g: Shot, dir: -1 | 1) {
    const idx = rows.findIndex((x) => x.id === g.id);
    const j = idx + dir;
    if (j < 0 || j >= rows.length) return;
    const ids = rows.map((x) => x.id);
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    await reorder.mutateAsync({ ids });
    await gallery.refetch();
  }

  function startEdit(g: Shot) {
    setEditing(g);
    setEditForm({ title: g.title, caption: g.caption ?? "", category: g.category, sourceUrl: g.sourceUrl ?? "" });
  }

  async function saveEdit() {
    if (!editing) return;
    await save.mutateAsync({
      id: editing.id, title: editForm.title.trim() || editing.title, imageUrl: editing.imageUrl,
      caption: editForm.caption.trim() || undefined, category: editForm.category,
      sourceUrl: editForm.sourceUrl.trim() || undefined, active: editing.active, isFeatured: editing.isFeatured,
    });
    setEditing(null);
    await gallery.refetch();
  }

  async function remove(g: Shot) {
    if (!confirm(`Delete "${g.title}" from the gallery? Menu products are not affected.`)) return;
    await del.mutateAsync({ id: g.id });
    await gallery.refetch();
  }

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">Gallery management</h1>
          <p className="mt-1 text-sm text-muted-foreground">{rows.length} photographs · {rows.filter((r) => r.active).length} published</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={uploadCat} onChange={(e) => setUploadCat(e.target.value)} className="h-9 rounded-md border border-input bg-card px-3 text-sm">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => { void onPickFiles(e); }} />
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>
            <Upload className="mr-1.5 h-4 w-4" /> {busy ? "Uploading…" : "Upload photos"}
          </Button>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Select one or many JPG / PNG / WebP images (max 8 MB each). New uploads go into the chosen category and appear on the public gallery immediately.</p>
      {err && <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}

      <div className="mt-5 flex flex-wrap gap-2">
        <button onClick={() => setFilter("all")} className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === "all" ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>All</button>
        {CATEGORIES.map((c) => (
          <button key={c} onClick={() => setFilter(c)} className={`rounded-full border px-3 py-1 text-xs font-semibold ${filter === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{c}</button>
        ))}
      </div>

      {gallery.isLoading ? (
        <div className="mt-6 p-8 text-center text-muted-foreground">Loading…</div>
      ) : filtered.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
          No photographs in this category yet. Upload photos above to build the gallery.
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((g) => (
            <div key={g.id} className="overflow-hidden rounded-2xl border border-border bg-card">
              <div className="relative aspect-[4/3] bg-secondary">
                <img src={g.imageUrl} alt={g.title} loading="lazy" className="h-full w-full object-cover" />
                {g.isFeatured && <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase text-primary">Featured</span>}
                {!g.active && <span className="absolute right-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase text-primary-foreground">Hidden</span>}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-primary">{g.title}</p>
                <p className="truncate text-[11px] text-muted-foreground">{g.category}{g.caption ? ` · ${g.caption}` : ""}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1">
                  <button onClick={() => { void move(g, -1); }} title="Move up" className="rounded-full border border-border p-1"><ArrowUp className="h-3 w-3" /></button>
                  <button onClick={() => { void move(g, 1); }} title="Move down" className="rounded-full border border-border p-1"><ArrowDown className="h-3 w-3" /></button>
                  <button onClick={() => save.mutate({ id: g.id, title: g.title, imageUrl: g.imageUrl, caption: g.caption ?? undefined, category: g.category, sourceUrl: g.sourceUrl ?? undefined, active: g.active, isFeatured: !g.isFeatured }, { onSuccess: () => { void gallery.refetch(); } })} title="Toggle featured" className={`rounded-full border p-1 ${g.isFeatured ? "border-accent bg-accent/20" : "border-border"}`}><Star className="h-3 w-3" /></button>
                  <button onClick={() => save.mutate({ id: g.id, title: g.title, imageUrl: g.imageUrl, caption: g.caption ?? undefined, category: g.category, sourceUrl: g.sourceUrl ?? undefined, active: !g.active, isFeatured: g.isFeatured }, { onSuccess: () => { void gallery.refetch(); } })} className="rounded-full border border-border px-2 py-1 text-[11px] font-semibold">{g.active ? "Hide" : "Publish"}</button>
                  <button onClick={() => startEdit(g)} className="rounded-full border border-border px-2 py-1 text-[11px] font-semibold"><Pencil className="mr-0.5 inline h-3 w-3" />Edit</button>
                  <button onClick={() => { void remove(g); }} className="rounded-full border border-border p-1 text-destructive"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-primary/60 p-4 backdrop-blur-sm" onClick={() => setEditing(null)}>
          <div className="w-full max-w-md rounded-3xl border border-border bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-primary">Edit photograph</h2>
              <button onClick={() => setEditing(null)} className="rounded-full p-1.5 hover:bg-secondary"><X className="h-5 w-5" /></button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-muted-foreground">Title
                <Input value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} className="mt-1" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">Caption
                <textarea value={editForm.caption} onChange={(e) => setEditForm({ ...editForm, caption: e.target.value })} rows={2} className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm" />
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">Category
                <select value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold text-muted-foreground">Source / credit URL
                <Input value={editForm.sourceUrl} onChange={(e) => setEditForm({ ...editForm, sourceUrl: e.target.value })} className="mt-1" />
              </label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={() => { void saveEdit(); }}>Save</Button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
