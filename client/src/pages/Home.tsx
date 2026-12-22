import { Link } from "wouter";
import { ArrowRight, Coffee, UtensilsCrossed, QrCode } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { Button } from "@/components/ui/button";

export default function Home() {
  const menu = trpc.catalog.menu.useQuery();
  const gallery = trpc.catalog.gallery.useQuery();
  const content = trpc.catalog.content.useQuery();
  const hero = (content.data?.hero ?? {}) as Record<string, string>;
  const featured = (menu.data ?? []).filter((m) => m.isFeatured).slice(0, 4);
  const shots = (gallery.data?.items ?? []).slice(0, 3);

  return (
    <SiteLayout>
      <section className="relative overflow-hidden bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:py-24">
          <div>
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.25em] text-accent">Chattogram · Est. 2024</p>
            <h1 className="font-display text-5xl font-semibold leading-[1.05] md:text-6xl">
              {hero.title ?? "Slow-roasted coffee, served at your table."}
            </h1>
            <div className="gold-rule my-6 max-w-xs" />
            <p className="max-w-md text-base text-primary-foreground/75">
              {hero.subtitle ?? "Scan the QR code on your table, browse our menu, and order without waiting. Freshly brewed, freshly baked, every time."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-accent text-primary hover:bg-accent/90">
                <Link to="/menu">View the menu <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10">
                <Link to="/about">Find us</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {(shots.length ? shots : [{ id: "1", imageUrl: "", title: "Coffee" }, { id: "2", imageUrl: "", title: "Pastry" }]).map((g, i) => (
              <div key={g.id} className={`overflow-hidden rounded-2xl border border-primary-foreground/10 bg-primary-foreground/5 ${i === 0 ? "row-span-2" : ""}`}>
                {g.imageUrl ? (
                  <img src={g.imageUrl} alt={g.title} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full min-h-40 items-center justify-center text-primary-foreground/30"><Coffee className="h-10 w-10" /></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: QrCode, title: "Scan your table", text: "Each table has its own QR code — your order is linked to your seat automatically." },
            { icon: UtensilsCrossed, title: "Order in seconds", text: "Browse the full menu, customise sizes and add-ons, and send your order straight to the kitchen." },
            { icon: Coffee, title: "Pay your way", text: "Pay at the counter, or online once our payment gateway is live." },
          ].map((f) => (
            <div key={f.title} className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <f.icon className="mb-4 h-7 w-7 text-accent" />
              <h3 className="text-xl font-semibold text-primary">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-14">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Signature picks</p>
            <h2 className="mt-1 text-3xl font-semibold text-primary">From our kitchen</h2>
          </div>
          <Link to="/menu" className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Full menu →</Link>
        </div>
        {menu.isLoading ? (
          <p className="text-muted-foreground">Loading menu…</p>
        ) : featured.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
            <p className="text-muted-foreground">Our menu is being prepared. Check back shortly.</p>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((item) => (
              <Link key={item.id} to={`/menu/${item.slug}`} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:shadow-md">
                <div className="aspect-[4/3] overflow-hidden bg-secondary">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover transition group-hover:scale-105" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-muted-foreground/40"><Coffee className="h-8 w-8" /></div>
                  )}
                </div>
                <div className="p-4">
                  <h3 className="text-lg font-semibold text-primary">{item.name}</h3>
                  <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
                  <p className="mt-3 font-semibold text-primary">{formatBDT(item.price)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </SiteLayout>
  );
}
