import AdminLayout from "@/components/AdminLayout";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";

export default function AdminStaff() {
  const { user } = useAuth();
  const staff = trpc.admin.staff.useQuery();
  const setRole = trpc.admin.setStaffRole.useMutation({ onSuccess: () => staff.refetch() });
  return (
    <AdminLayout>
      <h1 className="text-3xl font-semibold text-primary">Staff &amp; roles</h1>
      <p className="mt-1 text-sm text-muted-foreground">Staff sign up at /signup, then you assign their role here.</p>
      <div className="mt-5 space-y-2">
        {(staff.data ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No users yet.</div>
        ) : (staff.data ?? []).map((u) => (
          <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card p-4">
            <div><p className="font-semibold text-primary">{u.name ?? "—"} {u.id === user?.id && <span className="text-xs text-muted-foreground">(you)</span>}</p><p className="text-xs text-muted-foreground">{u.email}</p></div>
            <select value={u.role} onChange={(e) => setRole.mutate({ id: u.id, role: e.target.value as never })} className="rounded-md border border-input bg-card px-3 py-1.5 text-sm">
              <option value="user">Customer (no staff access)</option>
              <option value="cashier">Cashier</option>
              <option value="kitchen">Kitchen Staff</option>
              <option value="manager">Restaurant Manager</option>
              <option value="super_admin">Super Admin / Owner</option>
            </select>
          </div>
        ))}
      </div>
    </AdminLayout>
  );
}
