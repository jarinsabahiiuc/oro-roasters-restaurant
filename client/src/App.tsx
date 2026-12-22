import { Route, Switch, Redirect } from "wouter";
import Protected from "./_core/Protected";
import { useAuth } from "./_core/useAuth";
import { CartProvider } from "@/lib/cart";
import Home from "./pages/Home";
import Menu from "./pages/Menu";
import MenuItemPage from "./pages/MenuItem";
import Gallery from "./pages/Gallery";
import About from "./pages/About";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import OrderTracking from "./pages/OrderTracking";
import QrEntry from "./pages/QrEntry";
import SharedQrEntry from "./pages/SharedQrEntry";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import Kitchen from "./pages/Kitchen";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminTables from "./pages/admin/AdminTables";
import AdminMenu from "./pages/admin/AdminMenu";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminCustomers from "./pages/admin/AdminCustomers";
import AdminGallery from "./pages/admin/AdminGallery";
import AdminContent from "./pages/admin/AdminContent";
import AdminOffers from "./pages/admin/AdminOffers";
import AdminReports from "./pages/admin/AdminReports";
import AdminStaff from "./pages/admin/AdminStaff";
import AdminSettings from "./pages/admin/AdminSettings";

const STAFF = ["super_admin", "manager", "cashier", "kitchen"];
const MANAGERS = ["super_admin", "manager"];

function StaffOnly({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="p-8 text-muted-foreground">Loading…</div>;
  if (!user) return <Redirect to="/login" />;
  if (!roles.includes(user.role)) return <div className="p-8">You don't have access to this page.</div>;
  return <>{children}</>;
}

export default function App() {
  return (
    <CartProvider>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/menu" component={Menu} />
        <Route path="/menu/:slug" component={MenuItemPage} />
        <Route path="/gallery" component={Gallery} />
        <Route path="/about" component={About} />
        <Route path="/cart" component={Cart} />
        <Route path="/checkout" component={Checkout} />
        <Route path="/order/:orderNumber" component={OrderTracking} />
        <Route path="/qr" component={SharedQrEntry} />
        <Route path="/t/:token" component={QrEntry} />
        <Route path="/login" component={Login} />
        <Route path="/signup" component={Signup} />
        <Route path="/kitchen">
          <StaffOnly roles={STAFF}><Kitchen /></StaffOnly>
        </Route>
        <Route path="/admin">
          <StaffOnly roles={STAFF}><AdminDashboard /></StaffOnly>
        </Route>
        <Route path="/admin/orders">
          <StaffOnly roles={STAFF}><AdminOrders /></StaffOnly>
        </Route>
        <Route path="/admin/payments">
          <StaffOnly roles={["super_admin", "manager", "cashier"]}><AdminPayments /></StaffOnly>
        </Route>
        <Route path="/admin/tables">
          <StaffOnly roles={MANAGERS}><AdminTables /></StaffOnly>
        </Route>
        <Route path="/admin/menu">
          <StaffOnly roles={MANAGERS}><AdminMenu /></StaffOnly>
        </Route>
        <Route path="/admin/categories">
          <StaffOnly roles={MANAGERS}><AdminCategories /></StaffOnly>
        </Route>
        <Route path="/admin/customers">
          <StaffOnly roles={MANAGERS}><AdminCustomers /></StaffOnly>
        </Route>
        <Route path="/admin/gallery">
          <StaffOnly roles={MANAGERS}><AdminGallery /></StaffOnly>
        </Route>
        <Route path="/admin/content">
          <StaffOnly roles={MANAGERS}><AdminContent /></StaffOnly>
        </Route>
        <Route path="/admin/offers">
          <StaffOnly roles={MANAGERS}><AdminOffers /></StaffOnly>
        </Route>
        <Route path="/admin/reports">
          <StaffOnly roles={MANAGERS}><AdminReports /></StaffOnly>
        </Route>
        <Route path="/admin/staff">
          <StaffOnly roles={["super_admin"]}><AdminStaff /></StaffOnly>
        </Route>
        <Route path="/admin/settings">
          <StaffOnly roles={["super_admin"]}><AdminSettings /></StaffOnly>
        </Route>
        <Route path="/dashboard">
          <Protected><Redirect to="/admin" /></Protected>
        </Route>
        <Route>{() => <div className="p-8">Not found</div>}</Route>
      </Switch>
    </CartProvider>
  );
}
