import { useState } from "react";
import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type SettingsData = {
  taxPercent: number;
  serviceChargePercent: number;
  restaurantName: string;
  facebookUrl: string;
  instagramUrl: string;
  bkashReceiverNumber: string;
  bkashEnabled: boolean;
  nagadReceiverNumber: string;
  nagadEnabled: boolean;
};

type SettingsFormProps = {
  initial: SettingsData;
  onSaved: () => void;
};

export default function AdminSettings() {
  const settings = trpc.admin.settings.useQuery();

  if (settings.isLoading) {
    return (
      <AdminLayout>
        <p className="text-muted-foreground">Loading settings...</p>
      </AdminLayout>
    );
  }

  if (settings.error || !settings.data) {
    return (
      <AdminLayout>
        <h1 className="text-3xl font-semibold text-primary">
          System settings
        </h1>
        <p className="mt-4 text-sm text-destructive">
          {settings.error?.message ?? "Settings could not be loaded."}
        </p>
      </AdminLayout>
    );
  }

  return (
    <SettingsForm
      initial={settings.data}
      onSaved={() => {
        void settings.refetch();
      }}
    />
  );
}

function SettingsForm({ initial, onSaved }: SettingsFormProps) {
  const save = trpc.admin.saveSettings.useMutation({
    onSuccess: () => {
      onSaved();
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const [form, setForm] = useState({
    taxPercent: String(initial.taxPercent),
    serviceChargePercent: String(initial.serviceChargePercent),
    restaurantName: initial.restaurantName,
    facebookUrl: initial.facebookUrl,
    instagramUrl: initial.instagramUrl,
    bkashReceiverNumber: initial.bkashReceiverNumber,
    bkashEnabled: initial.bkashEnabled,
    nagadReceiverNumber: initial.nagadReceiverNumber,
    nagadEnabled: initial.nagadEnabled,
  });

  const [saved, setSaved] = useState(false);

  function onSave() {
    save.mutate({
      taxPercent: Number(form.taxPercent),
      serviceChargePercent: Number(form.serviceChargePercent),
      restaurantName: form.restaurantName,
      facebookUrl: form.facebookUrl,
      instagramUrl: form.instagramUrl,
      bkashReceiverNumber: form.bkashReceiverNumber,
      bkashEnabled: form.bkashEnabled,
      nagadReceiverNumber: form.nagadReceiverNumber,
      nagadEnabled: form.nagadEnabled,
    });
  }

  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">
        System settings
      </h1>

      <div className="mt-5 max-w-lg space-y-4 rounded-2xl border border-border bg-card p-5">
        <div>
          <p className="mb-1 text-sm font-semibold">Restaurant name</p>
          <Input
            value={form.restaurantName}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                restaurantName: e.target.value,
              }))
            }
          />
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold">Tax percent</p>
          <Input
            type="number"
            value={form.taxPercent}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                taxPercent: e.target.value,
              }))
            }
          />
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold">
            Service charge percent
          </p>
          <Input
            type="number"
            value={form.serviceChargePercent}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                serviceChargePercent: e.target.value,
              }))
            }
          />
        </div>

        <div className="border-t border-border pt-4">
          <h2 className="text-lg font-semibold text-primary">
            Social media links
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            These links appear in the customer-facing website footer.
          </p>
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold">Facebook URL</p>
          <Input
            type="url"
            value={form.facebookUrl}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                facebookUrl: e.target.value,
              }))
            }
            placeholder="https://www.facebook.com/..."
          />
        </div>

        <div>
          <p className="mb-1 text-sm font-semibold">Instagram URL</p>
          <Input
            type="url"
            value={form.instagramUrl}
            onChange={(e) =>
              setForm((current) => ({
                ...current,
                instagramUrl: e.target.value,
              }))
            }
            placeholder="https://www.instagram.com/..."
          />
        </div>

        <div className="border-t border-border pt-4">
          <h2 className="text-lg font-semibold text-primary">Manual wallet payments</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manual verification only. Adding a receiving number does not enable automatic gateway verification.
          </p>
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.bkashEnabled} onChange={(e) => setForm((current) => ({ ...current, bkashEnabled: e.target.checked }))} />
            Enable bKash
          </label>
          <p className="mb-1 mt-2 text-sm font-semibold">bKash receiving number</p>
          <Input value={form.bkashReceiverNumber} onChange={(e) => setForm((current) => ({ ...current, bkashReceiverNumber: e.target.value }))} placeholder="01XXXXXXXXX" />
        </div>
        <div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={form.nagadEnabled} onChange={(e) => setForm((current) => ({ ...current, nagadEnabled: e.target.checked }))} />
            Enable Nagad
          </label>
          <p className="mb-1 mt-2 text-sm font-semibold">Nagad receiving number</p>
          <Input value={form.nagadReceiverNumber} onChange={(e) => setForm((current) => ({ ...current, nagadReceiverNumber: e.target.value }))} placeholder="01XXXXXXXXX" />
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={onSave} disabled={save.isPending}>
            {save.isPending ? "Saving..." : "Save settings"}
          </Button>
          {saved && (
            <span className="text-sm text-primary">Saved ✓</span>
          )}
        </div>

        {save.error && (
          <p className="text-sm text-destructive">
            {save.error.message}
          </p>
        )}
      </div>
    </AdminLayout>
  );
}