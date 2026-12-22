import SiteLayout from "@/components/SiteLayout";
import { trpc } from "@/_core/trpc";
import { MapPin, Phone, Clock, Mail } from "lucide-react";

export default function About() {
  const content = trpc.catalog.content.useQuery();
  const about = (content.data?.about ?? {}) as Record<string, string>;
  const contact = (content.data?.contact ?? {}) as Record<string, string>;
  return (
    <SiteLayout>
      <div className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">About us</p>
        <h1 className="mt-1 text-4xl font-semibold text-primary">ORO Roasters, Chattogram</h1>
        <div className="gold-rule my-6 max-w-xs" />
        <p className="text-base leading-relaxed text-muted-foreground">
          {about.story ?? "ORO Roasters is a specialty coffee house in the heart of Chattogram. We roast in small batches, bake fresh every morning, and serve every cup with care. Scan the QR code at your table to order — we'll bring it to you."}
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-5">
            <MapPin className="mb-2 h-5 w-5 text-accent" />
            <p className="font-semibold text-primary">Location</p>
            <p className="mt-1 text-sm text-muted-foreground">{contact.address ?? "GEC Circle, Chattogram, Bangladesh"}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <Clock className="mb-2 h-5 w-5 text-accent" />
            <p className="font-semibold text-primary">Opening hours</p>
            <p className="mt-1 text-sm text-muted-foreground">{contact.hours ?? "Daily 8:00 AM – 11:00 PM"}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <Phone className="mb-2 h-5 w-5 text-accent" />
            <p className="font-semibold text-primary">Phone</p>
            <p className="mt-1 text-sm text-muted-foreground">{contact.phone ?? "+880 1800-000000"}</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-5">
            <Mail className="mb-2 h-5 w-5 text-accent" />
            <p className="font-semibold text-primary">Email</p>
            <p className="mt-1 text-sm text-muted-foreground">{contact.email ?? "hello@ororoasters.com"}</p>
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}
