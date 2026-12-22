import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ContentDraft = {
  hero: { title: string; subtitle: string };
  contact: { address: string; phone: string; hours: string; email: string; tagline: string };
  about: { story: string };
};

function AdminContentForm({
  initial,
  onSaved,
}: {
  initial: ContentDraft;
  onSaved: () => void;
}) {
  const save = trpc.admin.saveContent.useMutation();
  const [hero, setHero] = useState(initial.hero);
  const [contact, setContact] = useState(initial.contact);
  const [about, setAbout] = useState(initial.about);
  const [saved, setSaved] = useState(false);

  async function saveAll() {
    await save.mutateAsync({ key: "hero", value: hero });
    await save.mutateAsync({ key: "contact", value: contact });
    await save.mutateAsync({ key: "about", value: about });
    onSaved();
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2000);
  }

  return (
    <div className="mt-5 space-y-5">
      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold text-primary">Homepage hero</h2>
        <div className="mt-3 space-y-2">
          <Input value={hero.title} onChange={(e) => setHero({ ...hero, title: e.target.value })} placeholder="Hero title" />
          <textarea value={hero.subtitle} onChange={(e) => setHero({ ...hero, subtitle: e.target.value })} rows={2} placeholder="Hero subtitle" className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm" />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold text-primary">Contact &amp; location</h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <Input value={contact.address} onChange={(e) => setContact({ ...contact, address: e.target.value })} placeholder="Address" />
          <Input value={contact.phone} onChange={(e) => setContact({ ...contact, phone: e.target.value })} placeholder="Phone" />
          <Input value={contact.hours} onChange={(e) => setContact({ ...contact, hours: e.target.value })} placeholder="Opening hours" />
          <Input value={contact.email} onChange={(e) => setContact({ ...contact, email: e.target.value })} placeholder="Email" />
          <Input value={contact.tagline} onChange={(e) => setContact({ ...contact, tagline: e.target.value })} placeholder="Footer tagline" />
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5">
        <h2 className="text-xl font-semibold text-primary">About story</h2>
        <textarea value={about.story} onChange={(e) => setAbout({ story: e.target.value })} rows={4} className="mt-3 w-full rounded-md border border-input bg-card px-3 py-2 text-sm" />
      </div>

      <div className="flex items-center gap-3">
        <Button onClick={() => { void saveAll(); }} disabled={save.isPending}>
          Save content
        </Button>
        {saved && <span className="text-sm text-primary">Saved</span>}
      </div>
    </div>
  );
}

export default function AdminContent() {
  const content = trpc.admin.content.useQuery();

  if (!content.data) {
    return (
      <AdminLayout>
        <h1 className="text-3xl font-semibold text-primary">Website content</h1>
        <p className="mt-5 text-sm text-muted-foreground">
          {content.isError ? "Could not load website content." : "Loading website content..."}
        </p>
      </AdminLayout>
    );
  }

  const h = (content.data.hero ?? {}) as Record<string, string>;
  const c = (content.data.contact ?? {}) as Record<string, string>;
  const a = (content.data.about ?? {}) as Record<string, string>;

  const initial: ContentDraft = {
    hero: { title: h.title ?? "", subtitle: h.subtitle ?? "" },
    contact: {
      address: c.address ?? "",
      phone: c.phone ?? "",
      hours: c.hours ?? "",
      email: c.email ?? "",
      tagline: c.tagline ?? "",
    },
    about: { story: a.story ?? "" },
  };

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Website content</h1>
      <AdminContentForm
        key={content.dataUpdatedAt}
        initial={initial}
        onSaved={() => { void content.refetch(); }}
      />
    </AdminLayout>
  );
}