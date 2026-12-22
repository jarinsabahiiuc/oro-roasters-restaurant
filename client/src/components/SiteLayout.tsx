import { Link, useLocation } from "wouter";
import {
  ShoppingBag,
  MapPin,
  Phone,
  Clock,
} from "lucide-react";
import { useCart, getTableSession } from "@/lib/cart";
import { trpc } from "@/_core/trpc";

const CURRENT_YEAR = new Date().getFullYear();

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const { count } = useCart();
  const [loc] = useLocation();
  const table = getTableSession();
  const content = trpc.catalog.content.useQuery();
  const settings = trpc.catalog.settings.useQuery();

  const facebookUrl =
    settings.data?.facebookUrl ?? "https://www.facebook.com/orochittagong/";

  const instagramUrl =
    settings.data?.instagramUrl ?? "https://www.instagram.com/orochittagong/";

  const info = (content.data?.contact ?? {}) as Record<string, string>;

  const nav = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/gallery", label: "Gallery" },
    { href: "/about", label: "About" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary font-display text-lg font-bold text-accent">O</span>
            <span className="font-display text-xl font-semibold leading-none text-primary">ORO <span className="text-accent">Roasters</span></span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            {nav.map((n) => (
              <Link key={n.href} to={n.href} className={`text-sm font-medium transition-colors ${loc === n.href ? "text-primary" : "text-muted-foreground hover:text-primary"}`}>
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {table && (
              <span className="hidden rounded-full border border-accent/50 bg-accent/10 px-3 py-1 text-xs font-semibold text-primary sm:inline">
                Table {table.tableNumber}
              </span>
            )}
            <Link to="/cart" className="relative flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card text-primary">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-primary">{count}</span>
              )}
            </Link>
          </div>
        </div>
        <div className="flex items-center justify-center gap-4 border-t border-border/50 px-4 py-1.5 text-xs text-muted-foreground md:hidden">
          {nav.map((n) => (
            <Link key={n.href} to={n.href} className={loc === n.href ? "font-semibold text-primary" : ""}>
              {n.label}
            </Link>
          ))}
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-16 bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
          <div>
            <div className="font-display text-2xl font-semibold text-accent">ORO Roasters</div>
            <p className="mt-2 max-w-xs text-sm text-primary-foreground/70">
              {info.tagline ?? "Specialty coffee, slow-roasted in Chattogram. Scan, order, and enjoy at your table."}
            </p>
          </div>
          <div className="space-y-2 text-sm text-primary-foreground/80">
            <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-accent" /> {info.address ?? "GEC Circle, Chattogram, Bangladesh"}</div>
            <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-accent" /> {info.phone ?? "+880 1800-000000"}</div>
            <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-accent" /> {info.hours ?? "Daily 8:00 AM – 11:00 PM"}</div>
          </div>
          <div className="flex flex-col gap-3 text-sm text-primary-foreground/70">
            <Link to="/menu" className="hover:text-accent">
              Browse the menu
            </Link>

            <Link to="/about" className="hover:text-accent">
              Visit us
            </Link>

            <Link to="/login" className="hover:text-accent">
              Staff login
            </Link>

            <div className="border-t border-primary-foreground/10 pt-3">
              <p className="mb-3 font-semibold text-accent">Follow ORO</p>

              <div className="flex flex-wrap items-center gap-4">
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Visit ORO Roasters on Facebook"
                  className="flex items-center gap-2 transition-colors hover:text-accent"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <path d="M13.5 21v-8h2.7l.4-3.1h-3.1V7.9c0-.9.3-1.5 1.6-1.5h1.7V3.6c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.1H7.3V13h2.8v8h3.4Z" />
                  </svg>
                  Facebook
                </a>

                <a
                  href={instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Visit ORO Roasters on Instagram"
                  className="flex items-center gap-2 transition-colors hover:text-accent"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-5 w-5"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                  Instagram
                </a>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-primary-foreground/10 py-4 text-center text-xs text-primary-foreground/50">
          © {CURRENT_YEAR} ORO Roasters · Chattogram, Bangladesh
        </div>
      </footer>
    </div>
  );
}
