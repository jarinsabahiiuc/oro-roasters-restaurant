import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/_core/trpc";
import { setTableSession } from "@/lib/cart";

export default function SharedQrEntry() {
  const [, navigate] = useLocation();
  const [selectedId, setSelectedId] = useState("");
  const tables = trpc.tables.available.useQuery(undefined, { retry: false });
  const selected = trpc.tables.select.useQuery(
    { id: selectedId },
    { enabled: Boolean(selectedId), retry: false },
  );

  useEffect(() => {
    if (!selected.data) return;
    setTableSession({
      token: selected.data.token,
      tableNumber: selected.data.tableNumber,
      label: selected.data.label,
    });
    navigate("/menu");
  }, [selected.data, navigate]);

  const error = tables.error?.message ?? selected.error?.message ?? null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary font-display text-2xl font-bold text-primary-foreground">O</div>
        <h1 className="mt-5 text-center text-3xl font-semibold text-primary">Welcome to ORO Roasters</h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          Select your table to browse the menu and place your order.
        </p>

        {error && (
          <p role="alert" className="mt-5 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        {tables.isLoading ? (
          <p className="mt-8 text-center text-sm text-muted-foreground">Loading available tables?</p>
        ) : (tables.data ?? []).length === 0 ? (
          <p className="mt-8 rounded-xl border border-border p-5 text-center text-sm text-muted-foreground">
            No tables are currently available. Please ask a staff member for assistance.
          </p>
        ) : (
          <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {(tables.data ?? []).map((table) => (
              <button
                key={table.id}
                type="button"
                disabled={Boolean(selectedId) || selected.isFetching}
                onClick={() => setSelectedId(table.id)}
                className="rounded-2xl border border-border bg-background px-4 py-5 text-left transition hover:border-primary hover:bg-primary/5 disabled:cursor-wait disabled:opacity-60"
              >
                <span className="block text-xs text-muted-foreground">TABLE</span>
                <span className="mt-1 block text-2xl font-semibold text-primary">{table.tableNumber}</span>
                {table.label && <span className="mt-1 block truncate text-xs text-muted-foreground">{table.label}</span>}
              </button>
            ))}
          </div>
        )}

        {selected.isFetching && (
          <p className="mt-5 text-center text-sm text-muted-foreground">Setting up your table?</p>
        )}
        {selected.error && (
          <button
            type="button"
            onClick={() => { setSelectedId(""); void tables.refetch(); }}
            className="mt-4 w-full rounded-full border border-border px-4 py-2 text-sm font-medium"
          >
            Choose a table again
          </button>
        )}
        <p className="mt-7 text-center text-xs text-muted-foreground">
          Need help? Please ask a member of our team.
        </p>
      </section>
    </main>
  );
}
