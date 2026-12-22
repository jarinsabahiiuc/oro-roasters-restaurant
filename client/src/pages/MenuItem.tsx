import { useState } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, Coffee, Minus, Plus } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";

export default function MenuItemPage() {
  const [, params] = useRoute("/menu/:slug");
  const slug = params?.slug ?? "";
  const item = trpc.catalog.menuItem.useQuery({ slug }, { enabled: Boolean(slug) });
  const { add } = useCart();
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [added, setAdded] = useState(false);

  if (item.isLoading) return <SiteLayout><div className="p-10 text-muted-foreground">Loading…</div></SiteLayout>;
  if (!item.data) return <SiteLayout><div className="p-10">Item not found. <Link to="/menu" className="underline">Back to menu</Link></div></SiteLayout>;

  const data = item.data;
  const selectedSize = data.sizes.find((s) => s.id === sizeId) ?? data.sizes.find((s) => s.isDefault) ?? data.sizes[0];
  const selectedAddons = data.addons.filter((a) => addonIds.includes(a.id));
  const unitPrice = data.price + (selectedSize?.priceDelta ?? 0) + selectedAddons.reduce((s, a) => s + a.price, 0);

  function onAdd() {
    add({
      menuItemId: data.id,
      name: data.name,
      imageUrl: data.imageUrl,
      sizeId: selectedSize?.id ?? null,
      sizeLabel: selectedSize?.label ?? null,
      addonIds: selectedAddons.map((a) => a.id),
      addonNames: selectedAddons.map((a) => a.name),
      unitPrice,
      quantity: qty,
      instructions: instructions.trim() || undefined,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  }

  return (
    <SiteLayout>
      <div className="mx-auto max-w-4xl px-4 py-8">
        <Link to="/menu" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="h-4 w-4" /> Back to menu</Link>
        <div className="grid gap-8 md:grid-cols-2">
          <div className="aspect-square overflow-hidden rounded-2xl border border-border bg-secondary">
            {data.imageUrl ? <img src={data.imageUrl} alt={data.name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-muted-foreground/40"><Coffee className="h-12 w-12" /></div>}
          </div>
          <div>
            {data.categoryName && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">{data.categoryName}</p>}
            <h1 className="mt-1 text-4xl font-semibold text-primary">{data.name}</h1>
            <p className="mt-3 text-sm text-muted-foreground">{data.description}</p>
            <p className="mt-4 text-2xl font-semibold text-primary">{formatBDT(unitPrice)}</p>
            {(data.dietaryTags || data.allergens) && (
              <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                {data.dietaryTags && <p><span className="font-semibold text-foreground">Dietary:</span> {data.dietaryTags}</p>}
                {data.allergens && <p><span className="font-semibold text-foreground">Allergens:</span> {data.allergens}</p>}
              </div>
            )}

            {data.sizes.length > 0 && (
              <div className="mt-6">
                <p className="mb-2 text-sm font-semibold text-primary">Size</p>
                <div className="flex flex-wrap gap-2">
                  {data.sizes.map((s) => (
                    <button key={s.id} onClick={() => setSizeId(s.id)} className={`rounded-full border px-4 py-1.5 text-sm ${selectedSize?.id === s.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
                      {s.label}{s.priceDelta !== 0 ? ` (+${formatBDT(s.priceDelta)})` : ""}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {data.addons.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold text-primary">Add-ons</p>
                <div className="space-y-2">
                  {data.addons.map((a) => (
                    <label key={a.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-card px-3 py-2 text-sm">
                      <span className="flex items-center gap-2">
                        <input type="checkbox" checked={addonIds.includes(a.id)} onChange={(e) => setAddonIds((prev) => (e.target.checked ? [...prev, a.id] : prev.filter((x) => x !== a.id)))} />
                        {a.name}
                      </span>
                      <span className="text-muted-foreground">+{formatBDT(a.price)}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-primary">Special instructions</p>
              <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={300} rows={2} placeholder="e.g. less sugar, no ice…" className="w-full rounded-xl border border-input bg-card px-3 py-2 text-sm" />
            </div>

            <div className="mt-6 flex items-center gap-4">
              <div className="flex items-center rounded-full border border-border bg-card">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2.5"><Minus className="h-4 w-4" /></button>
                <span className="w-8 text-center font-semibold">{qty}</span>
                <button onClick={() => setQty((q) => Math.min(50, q + 1))} className="p-2.5"><Plus className="h-4 w-4" /></button>
              </div>
              <Button onClick={onAdd} className="flex-1" size="lg">{added ? "Added to cart ✓" : `Add to cart · ${formatBDT(unitPrice * qty)}`}</Button>
            </div>
            {added && <Link to="/cart" className="mt-3 block text-center text-sm font-semibold text-primary underline">View cart →</Link>}
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
