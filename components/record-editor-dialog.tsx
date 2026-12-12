"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  AuthUser,
  CategoryRecord,
  OrderRecord,
  ProductRecord,
  UserRecord,
} from "@/lib/api";
import { showAlert } from "@/lib/alerts";

export type RecordKind = "users" | "categories" | "products" | "orders";
export type EditableRecord = UserRecord | CategoryRecord | ProductRecord | OrderRecord;
export type RecordPayload =
  | { username: string; password?: string; role: string }
  | { name: string; description: string | null }
  | { name: string; price: number; categoryId: number | null }
  | { userId?: number; productId: number; quantity: number };

type Props = {
  kind: RecordKind;
  record: EditableRecord | null;
  isAdmin: boolean;
  categories: CategoryRecord[];
  products: ProductRecord[];
  users: AuthUser[];
  onOpenChange: (open: boolean) => void;
  onSave: (payload: RecordPayload) => Promise<void>;
};

const titles: Record<RecordKind, string> = {
  users: "user",
  categories: "category",
  products: "product",
  orders: "order",
};

export default function RecordEditorDialog({
  kind,
  record,
  isAdmin,
  categories,
  products,
  users,
  onOpenChange,
  onSave,
}: Props) {
  const [name, setName] = useState(
    kind === "categories" || kind === "products"
      ? record && "name" in record ? record.name : ""
      : "",
  );
  const [description, setDescription] = useState(
    record && "description" in record ? record.description ?? "" : "",
  );
  const [price, setPrice] = useState(
    record && "price" in record ? String(record.price) : "",
  );
  const [categoryId, setCategoryId] = useState(
    record && "category_id" in record && record.category_id
      ? String(record.category_id)
      : "none",
  );
  const [username, setUsername] = useState(
    kind === "users" && record && "username" in record ? record.username : "",
  );
  const [password, setPassword] = useState("");
  const [role, setRole] = useState(
    kind === "users" && record && "role" in record ? record.role : "user",
  );
  const [userId, setUserId] = useState(
    record && "user_id" in record ? String(record.user_id) : users[0] ? String(users[0].id) : "",
  );
  const [productId, setProductId] = useState(
    record && "product_id" in record ? String(record.product_id) : products[0] ? String(products[0].id) : "",
  );
  const [quantity, setQuantity] = useState(
    record && "quantity" in record ? String(record.quantity) : "1",
  );
  const [saving, setSaving] = useState(false);
  const selectedOrderProduct = products.find((product) => String(product.id) === productId);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    let payload: RecordPayload;

    switch (kind) {
      case "categories":
        payload = { name: name.trim(), description: description.trim() || null };
        break;
      case "products":
        payload = {
          name: name.trim(),
          price: Number(price),
          categoryId: categoryId === "none" ? null : Number(categoryId),
        };
        break;
      case "users":
        payload = {
          username: username.trim(),
          role,
          ...(password ? { password } : {}),
        };
        break;
      case "orders":
        // Only admins choose the customer; the API places a user's order on their own account.
        payload = {
          ...(isAdmin ? { userId: Number(userId) } : {}),
          productId: Number(productId),
          quantity: Number(quantity),
        };
        break;
    }

    setSaving(true);
    try {
      await onSave(payload);
    } catch (error) {
      void showAlert(
        "error",
        `Could not save ${titles[kind]}`,
        error instanceof Error ? error.message : "Please check the values and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="record-dialog">
        <DialogHeader className="record-dialog-header">
          <DialogTitle className="record-dialog-title">
            {record ? "Edit" : "Add"} {titles[kind]}
          </DialogTitle>
          <DialogDescription>
            {kind === "products"
              ? "Choose a category from your existing categories."
              : kind === "orders"
                ? isAdmin ? "Select a customer and product." : "Select a product and quantity."
                : `Enter the ${titles[kind]} details below.`}
          </DialogDescription>
        </DialogHeader>

        <form className="record-form" onSubmit={handleSubmit}>
          {kind === "categories" && (
            <>
              <FormField label="Category name" htmlFor="record-name">
                <Input id="record-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} />
              </FormField>
              <FormField label="Description" htmlFor="record-description">
                <Input id="record-description" value={description} onChange={(event) => setDescription(event.target.value)} />
              </FormField>
            </>
          )}

          {kind === "products" && (
            <>
              <FormField label="Product name" htmlFor="record-name">
                <Input
                  id="record-name"
                  list="existing-product-names"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={150}
                  placeholder="Type a new name or choose an existing one"
                  autoComplete="off"
                />
                <datalist id="existing-product-names">
                  {[...new Set(products.map((product) => product.name))].map((productName) => (
                    <option key={productName} value={productName} />
                  ))}
                </datalist>
              </FormField>
              <FormField label="Price" htmlFor="record-price">
                <Input id="record-price" type="number" min="0" step="0.01" value={price} onChange={(event) => setPrice(event.target.value)} required />
              </FormField>
              <FormField label="Category" htmlFor="record-category">
                <Select value={categoryId} onValueChange={(value) => setCategoryId(value ?? "none")}>
                  <SelectTrigger id="record-category" className="record-select">
                    <SelectValue>
                      {categoryId === "none"
                        ? "Uncategorized"
                        : categories.find((category) => String(category.id) === categoryId)?.name ?? "Select a category"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Uncategorized</SelectItem>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={String(category.id)}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {!categories.length && <span className="record-field-note">Add a category first, or leave this uncategorized.</span>}
              </FormField>
            </>
          )}

          {kind === "users" && (
            <>
              <FormField label="Username" htmlFor="record-username">
                <Input id="record-username" value={username} onChange={(event) => setUsername(event.target.value)} required autoComplete="off" />
              </FormField>
              <FormField label={record ? "New password (optional)" : "Password"} htmlFor="record-password">
                <Input id="record-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} required={!record} autoComplete="new-password" />
              </FormField>
              <FormField label="Role" htmlFor="record-role">
                <Select value={role} onValueChange={(value) => setRole(value ?? "user")}>
                  <SelectTrigger id="record-role" className="record-select">
                    <SelectValue>{role === "admin" ? "Admin" : "User"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">User</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
            </>
          )}

          {kind === "orders" && (
            <>
              {isAdmin && <FormField label="Customer" htmlFor="record-user">
                <Select value={userId} onValueChange={(value) => setUserId(value ?? "")} required>
                  <SelectTrigger id="record-user" className="record-select">
                    <SelectValue>{users.find((user) => String(user.id) === userId)?.username ?? "Select a customer"}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((user) => <SelectItem key={user.id} value={String(user.id)}>{user.username}</SelectItem>)}
                  </SelectContent>
                </Select>
              </FormField>}
              <FormField label="Product" htmlFor="record-product">
                <Select value={productId} onValueChange={(value) => setProductId(value ?? "")} required>
                  <SelectTrigger id="record-product" className="record-select">
                    <SelectValue>
                      {selectedOrderProduct
                        ? `${selectedOrderProduct.name} · ${selectedOrderProduct.category_name || "Uncategorized"}`
                        : "Select a product"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((product) => (
                      <SelectItem key={product.id} value={String(product.id)}>
                        {product.name} · {product.category_name || "Uncategorized"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Quantity" htmlFor="record-quantity">
                <Input id="record-quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
              </FormField>
            </>
          )}

          <DialogFooter className="record-dialog-footer">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
            <Button type="submit" disabled={saving} className="record-save-button">
              {saving ? "Saving..." : record ? "Save changes" : `Add ${titles[kind]}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function FormField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="record-form-field">
      <Label htmlFor={htmlFor} className="record-form-label">{label}</Label>
      {children}
    </div>
  );
}
