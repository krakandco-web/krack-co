import type { SiteConfig } from "../../lib/site-config";

export type Fulfillment = {
  supplier_id: string;
  status: string;
  carrier: string | null;
  tracking_number: string | null;
  suppliers: { name: string } | null;
};

export type OrderItem = {
  variant_id: string;
  sku: string;
  product_name: string;
  pack_size: string;
  quantity: number;
  unit_price_paise: number;
};

export type AdminOrder = {
  id: string;
  status: string;
  total_paise: number;
  payment_method: string;
  created_at: string;
  email: string;
  address: Record<string, string>;
  order_fulfillments: Fulfillment[];
  payments: { status: string } | null;
  order_items?: OrderItem[];
};

export type AdminInventoryItem = {
  variant_id: string;
  on_hand: number;
  reserved: number;
  product_variants: {
    sku: string;
    pack_size: string;
    products: { name: string } | null;
  } | null;
};

export type AdminProductImage = {
  id: string;
  path: string;
  alt_text: string;
  display_order: number;
  url?: string;
};

export type AdminVariant = {
  id: string;
  sku: string;
  pack_size: string;
  price_paise: number;
  active: boolean;
  display_order: number;
  inventory: { on_hand: number; reserved: number } | null;
};

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category_id: string;
  collection_id: string | null;
  supplier_id: string;
  active: boolean;
  featured: boolean;
  product_images: AdminProductImage[];
  product_variants: AdminVariant[];
};

export type AdminCategory = {
  id: string;
  slug: string;
  name: string;
  description: string;
  display_order: number;
  active: boolean;
};

export type AdminCollection = {
  id: string;
  slug: string;
  name: string;
  description: string;
  active: boolean;
};

export type AdminSupplier = {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  active: boolean;
};

export type AdminShippingRate = {
  pin_prefix: string;
  fee_paise: number;
  cod_enabled: boolean;
  active: boolean;
};

export type AdminAuditLog = {
  id: string;
  actor_id: string | null;
  operation: string;
  entity_id: string;
  detail: Record<string, unknown>;
  created_at: string;
};

export type AdminData = {
  previewMode: boolean;
  orders: AdminOrder[];
  inventory: AdminInventoryItem[];
  products: AdminProduct[];
  categories: AdminCategory[];
  collections: AdminCollection[];
  suppliers: AdminSupplier[];
  shippingRates: AdminShippingRate[];
  siteConfig: SiteConfig;
  newsletterSubscribers: { email: string; consent_at: string }[];
  contactMessages: {
    id: string;
    email: string;
    subject: string;
    message: string;
    created_at: string;
  }[];
  auditLogs: AdminAuditLog[];
};

export async function adminRequest<T = { ok: boolean }>(body?: unknown): Promise<T> {
  const response = await fetch(
    "/api/admin",
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "The operation failed.");
  return data as T;
}

export async function uploadAdminImage(
  file: File,
  bucket: "product-media" | "site-media",
): Promise<{ path: string; publicUrl: string }> {
  const form = new FormData();
  form.append("file", file);
  form.append("bucket", bucket);
  const response = await fetch("/api/admin/upload", {
    method: "POST",
    body: form,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Image upload failed.");
  return data as { path: string; publicUrl: string };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
