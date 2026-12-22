import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/useAuth";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard, ClipboardList, ChefHat, QrCode, UtensilsCrossed, Tags, CreditCard,
  Users, Image, FileText, Percent, UserCog, BarChart3, Settings, LogOut,
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["super_admin", "manager", "cashier", "kitchen"] },
  { href: "/admin/orders", label: "Orders", icon: ClipboardList, roles: ["super_admin", "manager", "cashier", "kitchen"] },
  { href: "/kitchen", label: "Kitchen display", icon: ChefHat, roles: ["super_admin", "manager", "cashier", "kitchen"] },
  { href: "/admin/tables", label: "Tables & QR", icon: QrCode, roles: ["super_admin", "manager"] },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed, roles: ["super_admin", "manager"] },
  { href: "/admin/categories", label: "Categories", icon: Tags, roles: ["super_admin", "manager"] },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, roles: ["super_admin", "manager", "cashier"] },
  { href: "/admin/customers", label: "Customers", icon: Users, roles: ["super_admin", "manager"] },
  { href: "/admin/gallery", label: "Gallery", icon: Image, roles: ["super_admin", "manager"] },
  { href: "/admin/content", label: "Website content", icon: FileText, roles: ["super_admin", "manager"] },
  { href: "/admin/offers", label: "Offers", icon: Percent, roles: ["super_admin", "manager"] },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: ["super_admin", "manager"] },
  { href: "/admin/staff", label: "Staff & roles", icon: UserCog, roles: ["super_admin"] },
  { href: "/admin/settings", label: "Settings", icon: Settings, roles: ["super_admin"] },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [loc] = useLocation();
  const items = NAV.filter((n) => user && n.roles.includes(user.role));

  return (
    <div className="h-dvh overflow-hidden bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-primary text-primary-foreground md:flex">
        <div className="border-b border-primary-foreground/10 px-5 py-4">
          <Link to="/" className="font-display text-xl font-semibold text-accent">ORO Roasters</Link>
          <p className="mt-0.5 text-[11px] uppercase tracking-wider text-primary-foreground/50">Management</p>
        </div>
        <div className="border-b border-primary-foreground/10 px-3 py-2">
          <p className="truncate px-2 text-xs text-primary-foreground/60">{user?.email}</p>
          <Button variant="ghost" size="sm" className="mt-1 w-full justify-start text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground" onClick={() => { void logout(); }}>
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </div>
        <nav className="min-h-0 flex-1 space-y-0.5 overflow-y-auto p-3">
          {items.map((n) => (
            <Link key={n.href} to={n.href} className={`flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-1.5 text-sm transition ${loc === n.href ? "bg-accent text-primary font-semibold" : "text-primary-foreground/75 hover:bg-primary-foreground/10"}`}>
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      <div className="flex h-dvh min-w-0 flex-col md:ml-60">
        <div className="border-b border-border bg-card md:hidden">
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
            <p className="min-w-0 truncate text-xs text-muted-foreground">{user?.email}</p>
            <Button variant="ghost" size="sm" className="h-8 shrink-0 px-2" onClick={() => { void logout(); }}>
              <LogOut className="mr-1 h-4 w-4" /> Sign out
            </Button>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto px-3 py-2">
            {items.map((n) => (
              <Link key={n.href} to={n.href} className={`whitespace-nowrap rounded-full px-3 py-1 text-xs ${loc === n.href ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"}`}>{n.label}</Link>
            ))}
          </div>
        </div>
        <main className="min-h-0 flex-1 overflow-y-auto p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
