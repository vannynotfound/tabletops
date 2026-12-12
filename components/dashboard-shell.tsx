"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext, useCallback, useContext, useEffect, useState, type ReactNode,
} from "react";
import {
  Boxes, ChartNoAxesCombined, ClipboardList, Layers3, LogOut, Package, RefreshCw, Users,
  type LucideIcon,
} from "lucide-react";
import {
  apiRequest, ApiError, clearSession,
  type AuthUser, type CategoryRecord, type OrderRecord, type ProductRecord, type Role, type UserRecord,
} from "@/lib/api";
import useAuthGuard from "@/hooks/useAuthGuard";
import { showAlert, showToast } from "@/lib/alerts";
import RecordEditorDialog, {
  type EditableRecord, type RecordKind, type RecordPayload,
} from "@/components/record-editor-dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export type DataSet = {
  users: UserRecord[];
  categories: CategoryRecord[];
  products: ProductRecord[];
  orders: OrderRecord[];
};

type NavItem = { href: string; label: string; icon: LucideIcon; count?: keyof DataSet; adminOnly?: boolean };

// One entry per page. Admin-only pages are hidden from regular users and also
// redirect them away (see useRequireAdmin); the API enforces the same rules.
export const navItems: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: ChartNoAxesCombined },
  { href: "/dashboard/orders", label: "Orders", icon: ClipboardList, count: "orders" },
  { href: "/dashboard/products", label: "Products", icon: Package, count: "products" },
  { href: "/dashboard/categories", label: "Categories", icon: Layers3, count: "categories" },
  { href: "/dashboard/users", label: "Users", icon: Users, count: "users", adminOnly: true },
];

export const singularLabels: Record<RecordKind, string> = {
  users: "user",
  categories: "category",
  products: "product",
  orders: "order",
};

type DashboardContextValue = {
  user: AuthUser;
  isAdmin: boolean;
  data: DataSet;
  loading: boolean;
  openEditor: (kind: RecordKind, record?: EditableRecord) => void;
  requestDelete: (kind: RecordKind, record: EditableRecord) => void;
};

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const value = useContext(DashboardContext);
  if (!value) throw new Error("useDashboard must be used inside DashboardShell");
  return value;
}

/** Sends regular users back to the overview. Returns true when the page may render. */
export function useRequireAdmin() {
  const { isAdmin } = useDashboard();
  const router = useRouter();
  useEffect(() => {
    if (!isAdmin) router.replace("/dashboard");
  }, [isAdmin, router]);
  return isAdmin;
}

const emptyData: DataSet = { users: [], categories: [], products: [], orders: [] };

export default function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { isChecking } = useAuthGuard();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [data, setData] = useState<DataSet>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [editor, setEditor] = useState<{ kind: RecordKind; record: EditableRecord | null } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: RecordKind; id: number; label: string } | null>(null);

  const handleRequestError = useCallback(async (requestError: unknown, fallback: string) => {
    if (requestError instanceof ApiError && requestError.status === 401) {
      clearSession();
      await showAlert("warning", "Session expired", "Please sign in again to continue.");
      router.replace("/login");
      return;
    }
    setError(requestError instanceof Error ? requestError.message : fallback);
  }, [router]);

  const loadData = useCallback(async (role: Role) => {
    setLoading(true);
    try {
      const [categories, products, orders, users] = await Promise.all([
        apiRequest<CategoryRecord[]>("/categories"),
        apiRequest<ProductRecord[]>("/products"),
        apiRequest<OrderRecord[]>("/orders"),
        role === "admin" ? apiRequest<UserRecord[]>("/users") : Promise.resolve<UserRecord[]>([]),
      ]);
      setData({ users, categories, products, orders });
      setError("");
    } catch (requestError) {
      await handleRequestError(requestError, "Could not load your workspace.");
    } finally {
      setLoading(false);
    }
  }, [handleRequestError]);

  // The role shown in the UI comes from the API, not from what is saved in the browser.
  useEffect(() => {
    if (isChecking) return;
    let cancelled = false;
    void (async () => {
      try {
        const current = await apiRequest<AuthUser>("/auth/me");
        if (cancelled) return;
        setUser(current);
        await loadData(current.role);
      } catch (requestError) {
        if (!cancelled) await handleRequestError(requestError, "Could not load your account.");
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isChecking, loadData, handleRequestError]);

  async function handleLogout() {
    setLogoutDialogOpen(false);
    setLoggingOut(true);
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // The local session is cleared either way.
    }
    clearSession();
    void showToast("success", "Signed out");
    router.replace("/login");
  }

  async function saveRecord(payload: RecordPayload) {
    if (!editor || !user) return;
    const { kind, record } = editor;
    await apiRequest(`/${kind}${record ? `/${record.id}` : ""}`, {
      method: record ? "PUT" : "POST",
      body: JSON.stringify(payload),
    });
    setEditor(null);
    await loadData(user.role);
    void showToast("success", `${record ? "Updated" : "Created"} ${singularLabels[kind]}`);
  }

  async function deleteRecord() {
    if (!deleteTarget || !user) return;
    const { kind, id } = deleteTarget;
    setDeleteTarget(null);
    try {
      await apiRequest(`/${kind}/${id}`, { method: "DELETE" });
      await loadData(user.role);
      void showToast("success", `Deleted ${singularLabels[kind]}`);
    } catch (requestError) {
      void showAlert(
        "error",
        `Could not delete ${singularLabels[kind]}`,
        requestError instanceof Error ? requestError.message : "Please try again.",
      );
    }
  }

  if (isChecking || !user) {
    return (
      <main className="route-loading" aria-live="polite">
        {error || "Checking your session..."}
      </main>
    );
  }

  const isAdmin = user.role === "admin";
  const visibleNav = navItems.filter((item) => isAdmin || !item.adminOnly);
  const current = visibleNav.find((item) => item.href === pathname);

  const context: DashboardContextValue = {
    user,
    isAdmin,
    data,
    loading,
    openEditor: (kind, record) => setEditor({ kind, record: record ?? null }),
    requestDelete: (kind, record) => setDeleteTarget({ kind, id: record.id, label: getRecordLabel(kind, record) }),
  };

  return (
    <DashboardContext.Provider value={context}>
      <main className="dashboard-shell">
        <aside className="sidebar">
          <span className="brand sidebar-brand"><span className="brand-mark"><Boxes size={20} strokeWidth={2.5} /></span><span>Tabletop</span></span>
          <nav className="side-nav" aria-label="Dashboard navigation">
            <span className="nav-caption">MENU</span>
            {visibleNav.map(({ href, label, icon: Icon, count }) => (
              <Link key={href} href={href} className={`side-nav-link ${pathname === href ? "active" : ""}`} aria-current={pathname === href ? "page" : undefined}>
                <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
                {count && <span className="nav-count">{data[count].length}</span>}
              </Link>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <div className="sidebar-user">
              <span className="user-avatar">{user.username.slice(0, 1).toUpperCase()}</span>
              <span className="user-meta"><strong>{user.username}</strong><small>{user.role}</small></span>
              <button type="button" className="logout-button" onClick={() => setLogoutDialogOpen(true)} disabled={loggingOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
            </div>
          </div>
        </aside>

        <section className="dashboard-main">
          <header className="dashboard-topbar">
            <div className="breadcrumb"><span>Workspace</span><span className="breadcrumb-slash">/</span><strong>{current?.label ?? "Overview"}</strong></div>
            <button type="button" className="button refresh-button" onClick={() => void loadData(user.role)} disabled={loading}>
              <RefreshCw size={16} className={loading ? "spin" : ""} /> {loading ? "Updating..." : "Refresh"}
            </button>
          </header>

          <div className="dashboard-content">
            {error && <div className="dashboard-error" role="alert">{error}</div>}
            {children}
          </div>
          <footer className="dashboard-footer"><span>© 2026 Tabletop</span></footer>
        </section>

        <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
          <AlertDialogContent className="logout-dialog">
            <AlertDialogHeader className="logout-dialog-header">
              <AlertDialogTitle className="logout-dialog-title">Sign out of Tabletop?</AlertDialogTitle>
              <AlertDialogDescription className="logout-dialog-description">
                You’ll need to sign in again to access your workspace.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="logout-dialog-footer">
              <AlertDialogCancel className="logout-dialog-cancel" disabled={loggingOut}>Cancel</AlertDialogCancel>
              <AlertDialogAction className="logout-dialog-confirm" disabled={loggingOut} onClick={() => void handleLogout()}>Sign out</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
          <AlertDialogContent className="logout-dialog">
            <AlertDialogHeader className="logout-dialog-header">
              <AlertDialogTitle className="logout-dialog-title">Delete {deleteTarget?.label}?</AlertDialogTitle>
              <AlertDialogDescription className="logout-dialog-description">
                This can’t be undone. If other records still use it, the API will refuse the delete.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="logout-dialog-footer">
              <AlertDialogCancel className="logout-dialog-cancel">Cancel</AlertDialogCancel>
              <AlertDialogAction className="delete-dialog-confirm" onClick={() => void deleteRecord()}>Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {editor && (
          <RecordEditorDialog
            key={`${editor.kind}:${editor.record?.id ?? "new"}`}
            kind={editor.kind}
            record={editor.record}
            isAdmin={isAdmin}
            categories={data.categories}
            products={data.products}
            users={data.users}
            onOpenChange={(open) => { if (!open) setEditor(null); }}
            onSave={saveRecord}
          />
        )}
      </main>
    </DashboardContext.Provider>
  );
}

function getRecordLabel(kind: RecordKind, record: EditableRecord) {
  if (kind === "orders") return `order #${record.id}`;
  if (kind === "users" && "username" in record) return record.username;
  if ("name" in record) return record.name;
  return `record #${record.id}`;
}
