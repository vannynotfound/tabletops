"use client";

import { Children, type ReactNode } from "react";
import { ChartNoAxesCombined, Layers3, Package, Pencil, Plus, ShoppingBag, Trash2, Users } from "lucide-react";
import type { OrderRecord } from "@/lib/api";
import type { EditableRecord, RecordKind } from "@/components/record-editor-dialog";
import { singularLabels, useDashboard, useRequireAdmin } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";

function money(value: number | string) {
  return Number(value).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dateLabel(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function OverviewView() {
  const { user, isAdmin, data, loading } = useDashboard();
  const totalValue = data.orders.reduce((sum, order) => sum + Number(order.total_price || 0), 0);
  const latestOrders = [...data.orders]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);
  const show = (value: ReactNode) => (loading ? "—" : value);

  return (
    <>
      <PageHeading
        eyebrow={isAdmin ? "ADMIN OVERVIEW" : "YOUR ACCOUNT"}
        title={<>Good To See You, <span>{user.username.split("@")[0]}</span></>}
        description={isAdmin ? "Here’s what’s happening across the store." : "Here’s a summary of your orders."}
      />
      <div className="stats-grid">
        <StatCard tone="yellow" label={isAdmin ? "Total orders" : "My orders"} icon={<ShoppingBag size={19} />} value={show(data.orders.length)} />
        <StatCard tone="purple" label="Products" icon={<Package size={19} />} value={show(data.products.length)} />
        {isAdmin
          ? <StatCard tone="mint" label="Users" icon={<Users size={19} />} value={show(data.users.length)} />
          : <StatCard tone="mint" label="Categories" icon={<Layers3 size={19} />} value={show(data.categories.length)} />}
        <StatCard tone="pink" label={isAdmin ? "Order value" : "My order value"} icon={<ChartNoAxesCombined size={19} />} value={show(money(totalValue))} />
      </div>

      <div className="dashboard-panels">
        <section className="panel orders-panel">
          <div className="panel-heading"><h2>Recent orders</h2></div>
          <OrdersTable orders={latestOrders} loading={loading} showCustomer={isAdmin} compact />
        </section>
        <section className="panel category-panel">
          <div className="panel-heading"><h2>Categories</h2></div>
          {loading ? <div className="empty-state">Loading categories...</div> : data.categories.length ? (
            <div className="category-list">
              {data.categories.slice(0, 5).map((category, index) => (
                <div className="category-row" key={category.id}>
                  <span className={`category-icon category-${index % 4}`}><Package size={16} /></span>
                  <span className="category-name"><strong>{category.name}</strong><small>{category.description || "No description"}</small></span>
                  <span className="category-count">{category.product_count} items</span>
                </div>
              ))}
            </div>
          ) : <div className="empty-state">No categories yet.</div>}
        </section>
      </div>
    </>
  );
}

export function OrdersView() {
  const { isAdmin, data, loading, openEditor, requestDelete } = useDashboard();
  return (
    <>
      <PageHeading
        title={isAdmin ? "Orders" : "My orders"}
        description={isAdmin ? "Every order placed in the store." : "Place, change or cancel your orders."}
        action={<AddButton kind="orders" onClick={() => openEditor("orders")} />}
      />
      <section className="panel full-table-panel">
        <OrdersTable
          orders={data.orders}
          loading={loading}
          showCustomer={isAdmin}
          onEdit={(record) => openEditor("orders", record)}
          onDelete={(record) => requestDelete("orders", record)}
        />
      </section>
    </>
  );
}

export function ProductsView() {
  const { isAdmin, data, loading, openEditor } = useDashboard();
  const headers = ["ID", "PRODUCT", "CATEGORY", "PRICE", ...(isAdmin ? ["ACTIONS"] : [])];
  return (
    <>
      <PageHeading
        title="Products"
        description={isAdmin ? "Manage the product catalog." : "Browse the product catalog."}
        action={isAdmin && <AddButton kind="products" onClick={() => openEditor("products")} />}
      />
      <section className="panel full-table-panel">
        <DataTable loading={loading} empty="No products found." headers={headers}>
          {data.products.map((item) => (
            <tr key={item.id}>
              <td>#{item.id}</td><td><strong>{item.name}</strong></td><td>{item.category_name || "Uncategorized"}</td><td><strong>{money(item.price)}</strong></td>
              {isAdmin && <td><RowActions kind="products" record={item} /></td>}
            </tr>
          ))}
        </DataTable>
      </section>
    </>
  );
}

export function CategoriesView() {
  const { isAdmin, data, loading, openEditor } = useDashboard();
  const headers = ["ID", "CATEGORY", "DESCRIPTION", "PRODUCTS", ...(isAdmin ? ["ACTIONS"] : [])];
  return (
    <>
      <PageHeading
        title="Categories"
        description={isAdmin ? "Manage how products are grouped." : "See how products are grouped."}
        action={isAdmin && <AddButton kind="categories" onClick={() => openEditor("categories")} />}
      />
      <section className="panel full-table-panel">
        <DataTable loading={loading} empty="No categories found." headers={headers}>
          {data.categories.map((item) => (
            <tr key={item.id}>
              <td>#{item.id}</td><td><strong>{item.name}</strong></td><td>{item.description || "—"}</td><td>{item.product_count}</td>
              {isAdmin && <td><RowActions kind="categories" record={item} /></td>}
            </tr>
          ))}
        </DataTable>
      </section>
    </>
  );
}

export function UsersView() {
  const allowed = useRequireAdmin();
  const { user, data, loading, openEditor } = useDashboard();
  if (!allowed) return <div className="empty-state">Redirecting...</div>;
  return (
    <>
      <PageHeading
        title="Users"
        description="Manage accounts and who has admin access."
        action={<AddButton kind="users" onClick={() => openEditor("users")} />}
      />
      <section className="panel full-table-panel">
        <DataTable loading={loading} empty="No users found." headers={["ID", "USERNAME", "ROLE", "ORDERS", "ACTIONS"]}>
          {data.users.map((item) => (
            <tr key={item.id}>
              <td>#{item.id}</td>
              <td><span className="table-person"><span className="table-avatar">{item.username.slice(0, 1).toUpperCase()}</span>{item.username}{item.id === user.id && <small className="table-subline">(you)</small>}</span></td>
              <td><span className="role-pill">{item.role}</span></td>
              <td>{item.order_count ?? 0}</td>
              <td><RowActions kind="users" record={item} canDelete={item.id !== user.id} /></td>
            </tr>
          ))}
        </DataTable>
      </section>
    </>
  );
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: ReactNode; description: string; action?: ReactNode }) {
  return (
    <div className="dashboard-heading">
      <div>
        {eyebrow && <span className="eyebrow"><span className="eyebrow-dot" /> {eyebrow}</span>}
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function StatCard({ tone, label, icon, value }: { tone: string; label: string; icon: ReactNode; value: ReactNode }) {
  return (
    <article className={`stat-card stat-card-${tone}`}>
      <div className="stat-card-top"><span>{label}</span><span className="stat-card-icon">{icon}</span></div>
      <strong>{value}</strong>
    </article>
  );
}

function AddButton({ kind, onClick }: { kind: RecordKind; onClick: () => void }) {
  return (
    <Button type="button" className="crud-add-button" onClick={onClick}>
      <Plus size={16} /> Add {singularLabels[kind]}
    </Button>
  );
}

function OrdersTable({
  orders, loading, showCustomer, compact = false, onEdit, onDelete,
}: {
  orders: OrderRecord[];
  loading: boolean;
  showCustomer: boolean;
  compact?: boolean;
  onEdit?: (record: OrderRecord) => void;
  onDelete?: (record: OrderRecord) => void;
}) {
  if (loading) return <div className="empty-state">Loading orders...</div>;
  if (!orders.length) return <div className="empty-state">No orders to show yet.</div>;
  return (
    <div className="data-table-wrap">
      <table className="data-table">
        <thead><tr><th>ORDER</th>{showCustomer && <th>CUSTOMER</th>}<th>PRODUCT</th>{!compact && <th>DATE</th>}<th>AMOUNT</th>{!compact && <th>ACTIONS</th>}</tr></thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <td><span className="order-id">#{order.id.toString().padStart(4, "0")}</span></td>
              {showCustomer && <td><span className="table-person"><span className="table-avatar">{order.username.slice(0, 1).toUpperCase()}</span>{order.username}</span></td>}
              <td><span className="table-product">{order.product_name}</span>{!compact && <small className="table-subline">{order.category_name || "Uncategorized"} · Qty {order.quantity}</small>}</td>
              {!compact && <td>{dateLabel(order.created_at)}</td>}
              <td><strong className="table-price">{money(order.total_price)}</strong></td>
              {!compact && (
                <td>
                  <div className="row-actions">
                    <IconButton label="Edit" onClick={() => onEdit?.(order)} />
                    <IconButton label="Delete" destructive onClick={() => onDelete?.(order)} />
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RowActions({ kind, record, canDelete = true }: { kind: RecordKind; record: EditableRecord; canDelete?: boolean }) {
  const { openEditor, requestDelete } = useDashboard();
  return (
    <div className="row-actions">
      <IconButton label="Edit" onClick={() => openEditor(kind, record)} />
      {canDelete && <IconButton label="Delete" destructive onClick={() => requestDelete(kind, record)} />}
    </div>
  );
}

function IconButton({ label, destructive = false, onClick }: { label: string; destructive?: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant={destructive ? "destructive" : "outline"} size="icon-sm" aria-label={label} title={label} onClick={onClick}>
      {destructive ? <Trash2 size={14} /> : <Pencil size={14} />}
    </Button>
  );
}

function DataTable({ headers, children, loading, empty }: { headers: string[]; children: ReactNode; loading: boolean; empty: string }) {
  if (loading) return <div className="empty-state">Loading data...</div>;
  return (
    <div className="data-table-wrap">
      <table className="data-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{children}</tbody></table>
      {!Children.count(children) && <div className="empty-state">{empty}</div>}
    </div>
  );
}
