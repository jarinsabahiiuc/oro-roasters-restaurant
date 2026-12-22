import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowDown, ArrowUp, Pencil, Trash2, X } from "lucide-react";

type Cat = { id: string; name: string; slug: string; description: string | null; sortOrder: number; active: boolean };

export default function AdminCategories() {
  const { user } = useAuth();
  const isSuper = user?.role === "super_admin";
  const cats = trpc.admin.categories.useQuery();
  const save = trpc.admin.saveCategory.useMutation();
  const del = trpc.admin.deleteCategory.useMutation();
  const reorder = trpc.admin.reorderCategories.useMutation();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [editing, setEditing] = useState<Cat | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const rows = (cats.data ?? []) as Cat[];

  async function add() {
    setErr(null);
    if (!name.trim()) { setErr("Category name is required."); return; }
    try {
      await save.mutateAsync({ name: name.trim(), slug: slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-") });
      setName(""); setSlug("");
      await cats.refetch();
    } catch (e) { setErr(e instanceof Error ? e.message : "Failed"); }
  }

  async function move(c: Cat, dir: -1 | 1) {
    const idx = rows.findIndex((x) => x.id === c.id);
    const j = idx + dir;
    if (j < 0 || j >= rows.length) return;
    const ids = rows.map((x) => x.id);
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    await reorder.mutateAsync({ ids });
    await cats.refetch();
  }

  function startEdit(c: Cat) {
    setEditing(c); setEditName(c.name); setEditDesc(c.description ?? "");
  }

  async function saveEdit() {
    if (!editing) return;
    await save.mutateAsync({ id: editing.id, name: editName.trim(), slug: editing.slug, description: editDesc.trim() || undefined, active: editing.active });
    setEditing(null);
    await cats.refetch();
  }

  async function remove(c: Cat) {
    if (!confirm(`Delete category "${c.name}"? Items in it become uncategorised.`)) return;
    await del.mutateAsync({ id: c.id });
    await cats.refetch();
  }

  return (
    <AdminLayout>
      <h1 className="font-display text-3xl font-semibold text-primary">Categories</h1>
      <p className="mt-1 text-sm text-muted-foreground">Create, rename, reorder and hide menu categories.</p>
      <div className="mt-5 flex flex-wrap gap-2">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Category name" className="w-48" />
        <Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug (optional)" className="w-48" />
        <Button onClick={() => { void add(); }} disabled={save.isPending}>Add category</Button>
      </div>
      {err && <p className="mt-2 text-sm text-destructive">{err}</p>}

      <div className="mt-5 space-y-2">
        {cats.isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Loading…</div>
        ) : rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No categories yet. Add one to organise your menu.</div>
        ) : rows.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
            {editing?.id === c.id ? (
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} className="w-48" />
                <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Description" className="w-64" />
                <Button size="sm" onClick={() => { void saveEdit(); }}>Save</Button>
                <button onClick={() => setEditing(null)} className="p-1.5"><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <div>
                <p className="font-semibold text-primary">{c.name}</p>
                <p className="text-xs text-muted-foreground">/{c.slug} · {c.active ? "Active" : "Hidden"}{c.description ? ` · ${c.description}` : ""}</p>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <button onClick={() => { void move(c, -1); }} title="Move up" className="rounded-full border border-border p-1.5"><ArrowUp className="h-3.5 w-3.5" /></button>
              <button onClick={() => { void move(c, 1); }} title="Move down" className="rounded-full border border-border p-1.5"><ArrowDown className="h-3.5 w-3.5" /></button>
              <button onClick={() => startEdit(c)} className="rounded-full border border-border px-3 py-1 text-xs font-semibold"><Pencil className="mr-1 inline h-3 w-3" />Rename</button>
              <button onClick={() => save.mutate({ id: c.id, name: c.name, slug: c.slug, description: c.description ?? undefined, active: !c.active }, { onSuccess: () => { void cats.refetch(); } })} className="rounded-full border border-border px-3 py-1 text-xs font-semibold">{c.active ? "Hide" : "Show"}</button>
              {isSuper && (
                <button onClick={() => { void remove(c); }} className="rounded-full border border-border px-2 py-1 text-xs font-semibold text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
