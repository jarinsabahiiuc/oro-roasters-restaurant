import { Link } from "wouter";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import { useCart, getTableSession } from "@/lib/cart";
import { formatBDT } from "@shared/types";
import { Button } from "@/components/ui/button";
import { trpc } from "@/_core/trpc";

export default function Cart() {
  const { lines, updateQty, remove, subtotal } = useCart();
  const table = getTableSession();
  const settings = trpc.catalog.settings.useQuery();
  const taxPct = settings.data?.taxPercent ?? 5;
  const svcPct = settings.data?.serviceChargePercent ?? 0;
  const tax = Math.round((subtotal * taxPct) / 100);
  const svc = Math.round((subtotal * svcPct) / 100);

  return (
    <SiteLayout>
      <div className="mx-auto max-w-3xl px-4 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Your order</p>
        <h1 className="mt-1 text-4xl font-semibold text-primary">Cart</h1>
        <div className="gold-rule my-6 max-w-xs" />
        {table && <p className="mb-4 text-sm text-muted-foreground">Ordering for <span className="font-semibold text-primary">Table {table.tableNumber}</span></p>}

        {lines.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
            <p className="font-medium text-primary">Your cart is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">Browse the menu and add something delicious.</p>
            <Button asChild className="mt-5"><Link to="/menu">Browse menu</Link></Button>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {lines.map((l, i) => (
                <div key={i} className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-card p-4">
                  <div className="min-w-0">
                    <p className="font-semibold text-primary">{l.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[l.sizeLabel, ...l.addonNames].filter(Boolean).join(" · ")}
                    </p>
                    {l.instructions && <p className="mt-1 text-xs italic text-muted-foreground">“{l.instructions}”</p>}
                    <p className="mt-1 text-sm font-semibold">{formatBDT(l.unitPrice)}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex items-center rounded-full border border-border">
                      <button onClick={() => updateQty(i, l.quantity - 1)} className="p-1.5"><Minus className="h-3.5 w-3.5" /></button>
                      <span className="w-7 text-center text-sm font-semibold">{l.quantity}</span>
                      <button onClick={() => updateQty(i, l.quantity + 1)} className="p-1.5"><Plus className="h-3.5 w-3.5" /></button>
                    </div>
                    <button onClick={() => remove(i)} className="text-muted-foreground hover:text-destructive"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-2xl border border-border bg-card p-5">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatBDT(subtotal)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax ({taxPct}%)</span><span>{formatBDT(tax)}</span></div>
                {svcPct > 0 && <div className="flex justify-between"><span className="text-muted-foreground">Service charge ({svcPct}%)</span><span>{formatBDT(svc)}</span></div>}
                <div className="mt-2 flex justify-between border-t border-border pt-2 text-base font-semibold text-primary"><span>Total</span><span>{formatBDT(subtotal + tax + svc)}</span></div>
              </div>
              <Button asChild size="lg" className="mt-5 w-full"><Link to="/checkout">Proceed to checkout</Link></Button>
            </div>
          </>
        )}
      </div>
    </SiteLayout>
  );
}
