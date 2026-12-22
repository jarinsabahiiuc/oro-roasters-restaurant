import { useMemo, useRef, useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { formatBDT } from "@shared/types";
import { uploadImage } from "@/lib/upload";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Plus, Trash2, X } from "lucide-react";

type Size = { label: string; priceDelta: number; isDefault?: boolean };
type Addon = { name: string; price: number; active?: boolean };
type Row = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  published: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  imageCredit: string | null;
  dietaryTags: string | null;
  allergens: string | null;
  sortOrder: number;
  sizes: { id: string; label: string; priceDelta: number; isDefault: boolean }[];
  addons: { id: string; name: string; price: number; active: boolean }[];
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function AdminMenu() {
  const { user } = useAuth();
  const isSuper = user?.role === "super_admin";
  const menu = trpc.admin.menuWithOptions.useQuery();
  const cats = trpc.admin.categories.useQuery();
  const uploadMut = trpc.files.uploadImage.useMutation();
  const save = trpc.admin.saveMenuItem.useMutation();
  const saveOptions = trpc.admin.saveItemOptions.useMutation();
  const del = trpc.admin.deleteMenuItem.useMutation();
  const reorder = trpc.admin.reorderMenu.useMutation();
  const toGallery = trpc.admin.addMenuItemToGallery.useMutation();

  const [editing, setEditing] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState<"all" | "published" | "draft">("all");
  const [q, setQ] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: "", description: "", price: "", categoryId: "", imageUrl: "", available: true, published: true,
    isFeatured: false, isBestseller: false, dietaryTags: "", allergens: "", imageCredit: "",
  });
  const [sizes, setSizes] = useState<Size[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);

  const rows = useMemo(() => (menu.data ?? []) as Row[], [menu.data]);
  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "published" && !r.published) return false;
      if (filter === "draft" && r.published) return false;
      if (term && !r.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [rows, filter, q]);

  function openNew() {
    setEditing(null);
    setForm({ name: "", description: "", price: "", categoryId: cats.data?.[0]?.id ?? "", imageUrl: "", available: true, published: false, isFeatured: false, isBestseller: false, dietaryTags: "", allergens: "", imageCredit: "" });
    setSizes([]); setAddons([]); setErr(null); setOpen(true);
  }

  function openEdit(r: Row) {
    setEditing(r);
    setForm({
      name: r.name, description: r.description ?? "", price: String(r.price / 100), categoryId: r.categoryId ?? "",
      imageUrl: r.imageUrl ?? "", available: r.available, published: r.published, isFeatured: r.isFeatured,
      isBestseller: r.isBestseller, dietaryTags: r.dietaryTags ?? "", allergens: r.allergens ?? "", imageCredit: r.imageCredit ?? "",
    });
    setSizes(r.sizes.map((s) => ({ label: s.label, priceDelta: s.priceDelta, isDefault: s.isDefault })));
    setAddons(r.addons.map((a) => ({ name: a.name, price: a.price, active: a.active })));
    setErr(null); setOpen(true);
  }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setErr(null); setBusy(true);
    try {
      const url = await uploadImage(file, { upload: (i) => uploadMut.mutateAsync(i) });
      setForm((f) => ({ ...f, imageUrl: url }));
    } catch (ex) { setErr(ex instanceof Error ? ex.message : "Upload failed"); }
    finally { setBusy(false); }
  }

  async function submit() {
    setErr(null);
    if (!form.name.trim()) { setErr("Name is required."); return; }
    const priceNum = Number(form.price);
    if (!Number.isFinite(priceNum) || priceNum < 0) { setErr("Enter a valid price in BDT."); return; }
    setBusy(true);
    try {
      const saved = await save.mutateAsync({
        id: editing?.id,
        name: form.name.trim(),
        slug: editing?.slug ?? slugify(form.name),
        description: form.description.trim() || undefined,
        categoryId: form.categoryId || null,
        price: Math.round(priceNum * 100),
        imageUrl: form.imageUrl.trim() || null,
        available: form.available,
        published: form.published,
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
        imageCredit: form.imageCredit.trim() || null,
        dietaryTags: form.dietaryTags.trim() || null,
        allergens: form.allergens.trim() || null,
      });
      await saveOptions.mutateAsync({
        menuItemId: saved.id,
        sizes: sizes.filter((s) => s.label.trim()).map((s) => ({ label: s.label.trim(), priceDelta: Math.round(s.priceDelta), isDefault: s.isDefault })),
        addons: addons.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), price: Math.round(a.price), active: a.active ?? true })),
      });
      await menu.refetch();
      setOpen(false);
    } catch (ex) { setErr(ex instanceof Error ? ex.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function move(r: Row, dir: -1 | 1) {
    const idx = rows.findIndex((x) => x.id === r.id);
    const j = idx + dir;
    if (j < 0 || j >= rows.length) return;
    const ids = rows.map((x) => x.id);
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    await reorder.mutateAsync({ ids });
    await menu.refetch();
  }

  async function remove(r: Row) {
    if (!confirm(`Delete "${r.name}"? This cannot be undone.`)) return;
    await del.mutateAsync({ id: r.id });
    await menu.refetch();
  }

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-semibold text-primary">Menu management</h1>
          <p className="mt-1 text-sm text-muted-foreground">{rows.length} items · {rows.filter((r) => r.published).length} published · {rows.filter((r) => !r.published).length} drafts</p>
        </div>
        <Button onClick={openNew}><Plus className="mr-1.5 h-4 w-4" /> Add product</Button>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(["all", "published", "draft"] as const).map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize ${filter === f ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{f}</button>
        ))}
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" className="w-56" />
      </div>

      <div className="mt-5 space-y-2">
        {menu.isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
            No products match. Add a product to get started.
          </div>
        ) : filtered.map((m) => (
          <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-secondary">
              {m.imageUrl ? <img src={m.imageUrl} alt={m.name} loading="lazy" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground/40"><ImagePlus className="h-5 w-5" /></div>}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-primary">
                {m.name}
                {m.isBestseller && <span className="ml-2 rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">Bestseller</span>}
                {m.isFeatured && <span className="ml-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary">Featured</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {m.categoryName ?? "Uncategorised"} · {formatBDT(m.price)} · {m.published ? "Published" : "Draft"} · {m.available ? "Available" : "Unavailable"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button onClick={() => { void move(m, -1); }} title="Move up" className="rounded-full border border-border p-1.5"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button onClick={() => { void move(m, 1); }} title="Move down" className="rounded-full border border-border p-1.5"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button onClick={() => save.mutate({ id: m.id, name: m.name, slug: m.slug, price: m.price, categoryId: m.categoryId, description: m.description ?? undefined, imageUrl: m.imageUrl, available: m.available, published: !m.published, isFeatured: m.isFeatured, isBestseller: m.isBestseller, dietaryTags: m.dietaryTags, allergens: m.allergens, imageCredit: m.imageCredit }, { onSuccess: () => { void menu.refetch(); } })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">
                {m.published ? "Unpublish" : "Publish"}
              </button>
              <button onClick={() => save.mutate({ id: m.id, name: m.name, slug: m.slug, price: m.price, categoryId: m.categoryId, description: m.description ?? undefined, imageUrl: m.imageUrl, available: !m.available, published: m.published, isFeatured: m.isFeatured, isBestseller: m.isBestseller, dietaryTags: m.dietaryTags, allergens: m.allergens, imageCredit: m.imageCredit }, { onSuccess: () => { void menu.refetch(); } })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">
                {m.available ? "Mark unavailable" : "Mark available"}
              </button>
              {m.imageUrl && (
                <button onClick={() => toGallery.mutate({ menuItemId: m.id })} title="Add photo to gallery" className="rounded-full border border-border px-3 py-1 text-xs font-semibold">→ Gallery</button>
              )}
              <button onClick={() => openEdit(m)} className="rounded-full border border-border px-3 py-1 text-xs font-semibold"><Pencil className="mr-1 inline h-3 w-3" />Edit</button>
              {isSuper && (
                <button onClick={() => { void remove(m); }} className="rounded-full border border-border px-2 py-1 text-xs font-semibold text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          </div>
        ))}
      </div>

      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-primary/60 p-3 backdrop-blur-sm sm:p-6" onClick={() => setOpen(false)}>
          <div className="w-full max-w-3xl rounded-3xl border border-border bg-card p-5 shadow-2xl sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-semibold text-primary">{editing ? "Edit product" : "New product"}</h2>
              <button onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-secondary"><X className="h-5 w-5" /></button>
            </div>
            {err && <p className="mt-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{err}</p>}

            <div className="mt-4 grid gap-4 md:grid-cols-[200px_1fr]">
              <div>
                <div className="aspect-square overflow-hidden rounded-2xl border border-border bg-secondary">
                  {form.imageUrl ? <img src={form.imageUrl} alt="Preview" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground/40"><ImagePlus className="h-8 w-8" /></div>}
                </div>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { void onPickFile(e); }} />
                <Button type="button" variant="outline" size="sm" className="mt-2 w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
                  {busy ? "Uploading…" : form.imageUrl ? "Replace photo" : "Upload photo"}
                </Button>
                {form.imageUrl && <button type="button" onClick={() => setForm({ ...form, imageUrl: "" })} className="mt-1 w-full text-xs text-muted-foreground underline">Remove photo</button>}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="sm:col-span-2 text-xs font-semibold text-muted-foreground">Name
                  <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1" placeholder="e.g. Peri Peri Chicken Platter" />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-muted-foreground">Description
                  <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="mt-1 w-full rounded-md border border-input bg-card px-3 py-2 text-sm" />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Price (BDT)
                  <Input type="number" min="0" step="1" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} className="mt-1" />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Category
                  <select value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} className="mt-1 h-9 w-full rounded-md border border-input bg-card px-3 text-sm">
                    <option value="">Uncategorised</option>
                    {(cats.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Dietary tags
                  <Input value={form.dietaryTags} onChange={(e) => setForm({ ...form, dietaryTags: e.target.value })} className="mt-1" placeholder="e.g. Vegetarian" />
                </label>
                <label className="text-xs font-semibold text-muted-foreground">Allergens
                  <Input value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} className="mt-1" placeholder="e.g. Dairy, Gluten" />
                </label>
                <label className="sm:col-span-2 text-xs font-semibold text-muted-foreground">Photo credit / source
                  <Input value={form.imageCredit} onChange={(e) => setForm({ ...form, imageCredit: e.target.value })} className="mt-1" placeholder="Attribution for the photograph" />
                </label>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-4 text-sm">
              {([
                ["available", "Available"],
                ["published", "Published"],
                ["isFeatured", "Featured"],
                ["isBestseller", "Bestseller"],
              ] as const).map(([k, label]) => (
                <label key={k} className="flex items-center gap-2">
                  <input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} /> {label}
                </label>
              ))}
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-primary">Sizes</p>
                  <button type="button" onClick={() => setSizes([...sizes, { label: "", priceDelta: 0, isDefault: sizes.length === 0 }])} className="text-xs font-semibold text-primary underline">+ Add size</button>
                </div>
                <div className="mt-2 space-y-2">
                  {sizes.length === 0 && <p className="text-xs text-muted-foreground">No sizes — single price.</p>}
                  {sizes.map((s, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <Input value={s.label} onChange={(e) => setSizes(sizes.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Label" className="h-8 text-xs" />
                      <Input type="number" value={s.priceDelta / 100} onChange={(e) => setSizes(sizes.map((x, j) => (j === i ? { ...x, priceDelta: Math.round(Number(e.target.value) * 100) } : x)))} placeholder="+BDT" className="h-8 w-20 text-xs" />
                      <button type="button" onClick={() => setSizes(sizes.filter((_, j) => j !== i))} className="p-1 text-destructive"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-primary">Add-ons</p>
                  <button type="button" onClick={() => setAddons([...addons, { name: "", price: 0, active: true }])} className="text-xs font-semibold text-primary underline">+ Add add-on</button>
                </div>
                <div className="mt-2 space-y-2">
                  {addons.length === 0 && <p className="text-xs text-muted-foreground">No add-ons.</p>}
                  {addons.map((a, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <Input value={a.name} onChange={(e) => setAddons(addons.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} placeholder="Name" className="h-8 text-xs" />
                      <Input type="number" value={a.price / 100} onChange={(e) => setAddons(addons.map((x, j) => (j === i ? { ...x, price: Math.round(Number(e.target.value) * 100) } : x)))} placeholder="BDT" className="h-8 w-20 text-xs" />
                      <button type="button" onClick={() => setAddons(addons.filter((_, j) => j !== i))} className="p-1 text-destructive"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={() => { void submit(); }} disabled={busy}>{busy ? "Saving…" : editing ? "Save changes" : "Create product"}</Button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
