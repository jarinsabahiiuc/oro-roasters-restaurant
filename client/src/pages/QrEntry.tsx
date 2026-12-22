import { useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { trpc } from "@/_core/trpc";
import { setTableSession } from "@/lib/cart";

export default function QrEntry() {
  const [, params] = useRoute("/t/:token");
  const token = params?.token ?? "";
  const [, navigate] = useLocation();
  const resolved = trpc.tables.resolve.useQuery({ token }, { enabled: Boolean(token), retry: false });
  const error = resolved.error?.message ?? null;

  useEffect(() => {
    if (resolved.data) {
      setTableSession({ token, tableNumber: resolved.data.tableNumber, label: resolved.data.label });
      navigate("/menu");
    }
  }, [resolved.data, token, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary p-6 text-center text-primary-foreground">
      <div className="max-w-sm">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent font-display text-2xl font-bold text-primary">O</div>
        {error ? (
          <>
            <h1 className="text-2xl font-semibold">Invalid table code</h1>
            <p className="mt-2 text-sm text-primary-foreground/70">{error}</p>
            <a href="/menu" className="mt-5 inline-block rounded-full bg-accent px-5 py-2 text-sm font-semibold text-primary">Browse menu</a>
          </>
        ) : (
          <>
            <h1 className="text-2xl font-semibold">Setting your table…</h1>
            <p className="mt-2 text-sm text-primary-foreground/70">One moment while we open the menu for your table.</p>
          </>
        )}
      </div>
    </div>
  );
}
