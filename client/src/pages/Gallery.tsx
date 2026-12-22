import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ChevronLeft, ChevronRight, Image as ImageIcon, X } from "lucide-react";
import SiteLayout from "@/components/SiteLayout";
import { trpc } from "@/_core/trpc";

const PAGE = 24;

type Shot = { id: string; title: string; imageUrl: string; caption: string | null; category: string; isFeatured: boolean };

export default function Gallery() {
  const [cat, setCat] = useState<string | undefined>(undefined);
  const [limit, setLimit] = useState(PAGE);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const gallery = trpc.catalog.gallery.useQuery({ category: cat, limit, offset: 0 });
  const cats = trpc.catalog.galleryCategories.useQuery();

  const items = (gallery.data?.items ?? []) as Shot[];
  const total = gallery.data?.total ?? 0;

  const close = useCallback(() => setLightbox(null), []);
  const step = useCallback((d: number) => setLightbox((i) => (i === null ? null : (i + d + items.length) % items.length)), [items.length]);

  useEffect(() => {
    if (lightbox === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [lightbox, close, step]);

  const active = lightbox !== null ? items[lightbox] : null;
  const catList = useMemo(() => cats.data ?? [], [cats.data]);

  return (
    <SiteLayout>
      <div className="mx-auto max-w-6xl px-4 py-8 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">Gallery</p>
            <h1 className="mt-1 font-display text-4xl font-semibold text-primary sm:text-5xl">Inside ORO</h1>
            <div className="gold-rule my-4 max-w-xs" />
            <p className="max-w-xl text-sm text-muted-foreground">A visual tour of our kitchen, coffee bar and dining room. Tap any photograph to view it full screen.</p>
          </div>
          <Link to="/menu" className="rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90">
            Browse the menu &amp; order →
          </Link>
        </div>

        <div className="mt-6 flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
          <button onClick={() => { setCat(undefined); setLimit(PAGE); }} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium ${!cat ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>All</button>
          {catList.map((c) => (
            <button key={c} onClick={() => { setCat(c); setLimit(PAGE); }} className={`whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-medium ${cat === c ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>{c}</button>
          ))}
        </div>

        {gallery.isLoading ? (
          <div className="mt-6 columns-2 gap-4 sm:columns-3 lg:columns-4">
            {Array.from({ length: 8 }).map((_, i) => <div key={i} className="mb-4 h-48 animate-pulse break-inside-avoid rounded-2xl bg-card" />)}
          </div>
        ) : items.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-dashed border-border bg-card p-12 text-center">
            <ImageIcon className="mx-auto mb-3 h-8 w-8 text-muted-foreground/50" />
            <p className="font-medium text-primary">No photos in this category yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Our gallery is being curated. Check back soon.</p>
          </div>
        ) : (
          <>
            <div className="mt-6 columns-2 gap-4 sm:columns-3 lg:columns-4">
              {items.map((g, i) => (
                <button key={g.id} onClick={() => setLightbox(i)} className="group relative mb-4 block w-full break-inside-avoid overflow-hidden rounded-2xl border border-border bg-card text-left shadow-sm">
                  <img src={g.imageUrl} alt={g.title} loading="lazy" className="w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-primary/85 to-transparent p-3 opacity-0 transition group-hover:opacity-100">
                    <p className="text-sm font-semibold text-primary-foreground">{g.title}</p>
                    {g.caption && <p className="line-clamp-2 text-[11px] text-primary-foreground/80">{g.caption}</p>}
                  </div>
                </button>
              ))}
            </div>
            {items.length < total && (
              <div className="mt-4 text-center">
                <button onClick={() => setLimit((l) => l + PAGE)} className="rounded-full border border-primary/30 bg-card px-5 py-2 text-sm font-semibold text-primary hover:border-accent">
                  Load more ({total - items.length} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {active && (
        <div className="fixed inset-0 z-50 flex flex-col bg-primary/95 backdrop-blur" onClick={close}>
          <div className="flex items-center justify-between px-4 py-3 text-primary-foreground">
            <span className="text-xs text-primary-foreground/70">{lightbox! + 1} / {items.length}</span>
            <button onClick={close} aria-label="Close" className="rounded-full p-2 hover:bg-primary-foreground/10"><X className="h-5 w-5" /></button>
          </div>
          <div className="relative flex flex-1 items-center justify-center px-2 pb-4" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => step(-1)} aria-label="Previous" className="absolute left-2 z-10 rounded-full bg-primary-foreground/10 p-2 text-primary-foreground hover:bg-primary-foreground/20 sm:left-6"><ChevronLeft className="h-6 w-6" /></button>
            <figure className="flex max-h-full flex-col items-center">
              <img src={active.imageUrl} alt={active.title} className="max-h-[72vh] max-w-full rounded-xl object-contain shadow-2xl" />
              <figcaption className="mt-3 max-w-xl text-center">
                <p className="font-display text-xl font-semibold text-accent">{active.title}</p>
                {active.caption && <p className="mt-1 text-sm text-primary-foreground/75">{active.caption}</p>}
              </figcaption>
            </figure>
            <button onClick={() => step(1)} aria-label="Next" className="absolute right-2 z-10 rounded-full bg-primary-foreground/10 p-2 text-primary-foreground hover:bg-primary-foreground/20 sm:right-6"><ChevronRight className="h-6 w-6" /></button>
          </div>
        </div>
      )}
    </SiteLayout>
  );
}
