import { useMemo, useState } from "react";
import { Link } from "wouter";
import { Coffee, Flame, Search, Star } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import ProductModal from "@/components/ProductModal";
import { trpc } from "@/_core/trpc";
import { formatBDT } from "@shared/types";
import { Input } from "@/components/ui/input";

type Item = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  available: boolean;
  isFeatured: boolean;
  isBestseller: boolean;
  categoryName: string | null;
  categorySlug: string | null;
};

function Card({ item, onOpen }: { item: Item; onOpen: (slug: string) => void }) {
  return (
    <button
      onClick={() => onOpen(item.slug)}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground/40"><Coffee className="h-9 w-9" /></div>
        )}
        <div className="absolute left-2 top-2 flex gap-1.5">
          {item.isBestseller && (
            <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary"><Flame className="h-3 w-3" /> Bestseller</span>
          )}
          {item.isFeatured && !item.isBestseller && (
            <span className="flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent"><Star className="h-3 w-3" /> Featured</span>
          )}
        </div>
        {!item.available && (
          <div className="absolute inset-0 flex items-center justify-center bg-primary/60">
            <span className="rounded-full bg-card px-3 py-1 text-xs font-semibold text-primary">Currently unavailable</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-semibold leading-tight text-primary">{item.name}</h3>
          <span className="whitespace-nowrap text-sm font-semibold text-primary">{formatBDT(item.price)}</span>
        </div>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{item.description}</p>
        {item.categoryName && <p className="mt-2 text-[10px] font-semibold uppercase tracking-wider text-accent">{item.categoryName}</p>}
      </div>
    </button>
  );
}

export default function Menu() {
  const [cat, setCat] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const cats = trpc.catalog.categories.useQuery();
  const menu = trpc.catalog.menu.useQuery({ categorySlug: cat, search: search.trim() || undefined });

  const items = useMemo(() => (menu.data ?? []) as Item[], [menu.data]);
  const featured = useMemo(() => items.filter((i) => i.isFeatured).slice(0, 8), [items]);
  const bestsellers = useMemo(() => items.filter((i) => i.isBestseller).slice(0, 8), [items]);
  const showSections = !cat && !search.trim();

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Our menu</p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-primary sm:text-5xl">Food &amp; beverages</h1>
            <div className="gold-rule my-4 max-w-xs" />
          </div>
          <Link to="/gallery" className="rounded-full border border-primary/20 bg-card px-4 py-2 text-sm font-semibold text-primary transition hover:border-accent">
            Explore the food gallery →
          </Link>
        </div>

        <div className="sticky top-[57px] z-30 -mx-4 mb-6 bg-background/95 px-4 py-3 backdrop-blur sm:top-[61px]">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              <button onClick={() => setCat(undefined)} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${!cat ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/40"}`}>
                All
              </button>
              {(cats.data ?? []).map((c) => (
                <button key={c.id} onClick={() => setCat(c.slug)} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium transition ${cat === c.slug ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary/40"}`}>
                  {c.name}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search menu…" className="pl-9" />
            </div>
          </div>
        </div>

        {menu.isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <Coffee className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
            <p className="font-medium text-primary">No items found</p>
            <p className="mt-1 text-sm text-muted-foreground">Try a different category or search term.</p>
          </div>
        ) : (
          <>
            {showSections && bestsellers.length > 0 && (
              <section className="mb-10">
                <div className="mb-4 flex items-center gap-2">
                  <Flame className="h-5 w-5 text-accent" />
                  <h2 className="font-display text-2xl font-semibold text-primary">Bestsellers</h2>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {bestsellers.map((item) => <Card key={item.id} item={item} onOpen={setOpenSlug} />)}
                </div>
              </section>
            )}
            {showSections && featured.length > 0 && (
              <section className="mb-10">
                <div className="mb-4 flex items-center gap-2">
                  <Star className="h-5 w-5 text-accent" />
                  <h2 className="font-display text-2xl font-semibold text-primary">Featured</h2>
                </div>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {featured.map((item) => <Card key={item.id} item={item} onOpen={setOpenSlug} />)}
                </div>
              </section>
            )}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold text-primary">
                  {cat ? (cats.data ?? []).find((c) => c.slug === cat)?.name ?? "Menu" : search.trim() ? "Search results" : "Full menu"}
                </h2>
                <span className="text-xs text-muted-foreground">{items.length} item{items.length === 1 ? "" : "s"}</span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => <Card key={item.id} item={item} onOpen={setOpenSlug} />)}
              </div>
            </section>
          </>
        )}
      </div>
      {openSlug && <ProductModal slug={openSlug} onClose={() => setOpenSlug(null)} />}
    </SiteLayout>
  );
}
