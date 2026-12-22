import { useEffect, useState } from "react";
import { Link } from "wouter";
import { Coffee, Minus, Plus, X } from "lucide-react";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";

export default function ProductModal({ slug, onClose }: { slug: string; onClose: () => void }) {
  const item = trpc.catalog.menuItem.useQuery({ slug }, { enabled: Boolean(slug) });
  const { add } = useCart();
  const [sizeId, setSizeId] = useState<string | null>(null);
  const [addonIds, setAddonIds] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [added, setAdded] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const data = item.data;
  const selectedSize = data?.sizes.find((s) => s.id === sizeId) ?? data?.sizes.find((s) => s.isDefault) ?? data?.sizes[0];
  const selectedAddons = (data?.addons ?? []).filter((a) => addonIds.includes(a.id));
  const unitPrice = (data?.price ?? 0) + (selectedSize?.priceDelta ?? 0) + selectedAddons.reduce((s, a) => s + a.price, 0);

  function onAdd() {
    if (!data) return;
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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-primary/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-border bg-card shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-card/90 text-primary shadow">
          <X className="h-5 w-5" />
        </button>
        {item.isLoading ? (
          <div className="p-12 text-center text-muted-foreground">Loading…</div>
        ) : !data ? (
          <div className="p-12 text-center">Item not found.</div>
        ) : (
          <div className="grid md:grid-cols-2">
            <div className="aspect-[4/3] overflow-hidden bg-secondary md:aspect-auto md:min-h-[420px]">
              {data.imageUrl ? (
                <img src={data.imageUrl} alt={data.name} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground/40"><Coffee className="h-12 w-12" /></div>
              )}
            </div>
            <div className="p-5 sm:p-6">
              {data.categoryName && <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-accent">{data.categoryName}</p>}
              <h2 className="mt-1 font-display text-3xl font-semibold text-primary">{data.name}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{data.description}</p>
              <p className="mt-3 text-2xl font-semibold text-primary">{formatBDT(unitPrice)}</p>
              {!data.available && (
                <p className="mt-2 inline-block rounded-full bg-destructive/10 px-3 py-1 text-xs font-semibold text-destructive">Currently unavailable</p>
              )}
              {(data.dietaryTags || data.allergens) && (
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {data.dietaryTags && <p><span className="font-semibold text-foreground">Dietary:</span> {data.dietaryTags}</p>}
                  {data.allergens && <p><span className="font-semibold text-foreground">Allergens:</span> {data.allergens}</p>}
                </div>
              )}

              {data.sizes.length > 0 && (
                <div className="mt-5">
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
                <div className="mt-4">
                  <p className="mb-2 text-sm font-semibold text-primary">Add-ons</p>
                  <div className="space-y-2">
                    {data.addons.map((a) => (
                      <label key={a.id} className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-background px-3 py-2 text-sm">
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

              <div className="mt-4">
                <p className="mb-2 text-sm font-semibold text-primary">Special instructions</p>
                <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={300} rows={2} placeholder="e.g. less sugar, no ice…" className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm" />
              </div>

              <div className="mt-5 flex items-center gap-3">
                <div className="flex items-center rounded-full border border-border bg-background">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-2.5"><Minus className="h-4 w-4" /></button>
                  <span className="w-8 text-center font-semibold">{qty}</span>
                  <button onClick={() => setQty((q) => Math.min(50, q + 1))} className="p-2.5"><Plus className="h-4 w-4" /></button>
                </div>
                <Button onClick={onAdd} disabled={!data.available} className="flex-1" size="lg">
                  {added ? "Added to cart ✓" : `Add to cart · ${formatBDT(unitPrice * qty)}`}
                </Button>
              </div>
              {added && <Link to="/cart" className="mt-3 block text-center text-sm font-semibold text-primary underline">View cart →</Link>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
