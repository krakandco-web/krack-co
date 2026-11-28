import "server-only";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { collections as defaultCollections, products as defaultProducts } from "./catalogue";
import { defaultSiteConfig, mergeSiteConfig, type SiteConfig } from "./site-config";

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

export type PreviewStore = {
  siteConfig: SiteConfig;
  categories: AdminCategory[];
  collections: AdminCollection[];
  suppliers: AdminSupplier[];
  products: AdminProduct[];
  shippingRates: AdminShippingRate[];
  auditLogs: AdminAuditLog[];
};

const stateFile = join(process.cwd(), ".krak-preview-state.json");

function slugify(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function initialPreviewStore(): PreviewStore {
  const categories: AdminCategory[] = defaultCollections.map((name, index) => ({
    id: `00000000-0000-4000-8000-00000000010${index + 1}`,
    slug: slugify(name),
    name,
    description: `${name} snack collection`,
    display_order: index,
    active: true,
  }));

  const suppliers: AdminSupplier[] = [
    {
      id: "00000000-0000-4000-8000-000000000201",
      name: "KRAK&CO. Kitchen",
      contact_name: "Kitchen Operations",
      email: "kitchen@krakandco.local",
      phone: "+919000000000",
      active: true,
    },
  ];

  const products: AdminProduct[] = defaultProducts.map((p, index) => {
    const cat =
      categories.find((c) => c.name === p.collection) ?? categories[0];
    const imageUrl =
      p.slug === "original-murukku"
        ? "/branding/original-murukku.webp"
        : p.slug === "peri-peri-murukku"
          ? "/branding/hero-peri-peri.webp"
          : undefined;
    return {
      id: `00000000-0000-4000-8000-00000000030${index + 1}`,
      slug: p.slug,
      name: p.name,
      description: p.description,
      category_id: cat.id,
      collection_id: null,
      supplier_id: suppliers[0].id,
      active: true,
      featured: true,
      product_images: imageUrl
        ? [
            {
              id: `00000000-0000-4000-8000-00000000040${index + 1}`,
              path: `products/${p.slug}.webp`,
              alt_text: p.name,
              display_order: 0,
              url: imageUrl,
            },
          ]
        : [],
      product_variants: [
        {
          id: `00000000-0000-4000-8000-00000000050${index + 1}`,
          sku: `KRAK-${index + 1}`,
          pack_size: p.size,
          price_paise: p.price,
          active: true,
          display_order: 0,
          inventory: { on_hand: 25, reserved: 0 },
        },
      ],
    };
  });

  return {
    siteConfig: defaultSiteConfig,
    categories,
    collections: [],
    suppliers,
    products,
    shippingRates: [
      { pin_prefix: "600", fee_paise: 4900, cod_enabled: true, active: true },
      { pin_prefix: "560", fee_paise: 5900, cod_enabled: true, active: true },
    ],
    auditLogs: [],
  };
}

export function readPreviewStore(): PreviewStore {
  try {
    if (existsSync(stateFile)) {
      const parsed = JSON.parse(readFileSync(stateFile, "utf8")) as Partial<PreviewStore>;
      const fallback = initialPreviewStore();
      return {
        siteConfig: mergeSiteConfig(parsed.siteConfig),
        categories: Array.isArray(parsed.categories) ? parsed.categories : fallback.categories,
        collections: Array.isArray(parsed.collections) ? parsed.collections : fallback.collections,
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : fallback.suppliers,
        products: Array.isArray(parsed.products) ? parsed.products : fallback.products,
        shippingRates: Array.isArray(parsed.shippingRates) ? parsed.shippingRates : fallback.shippingRates,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
    }
  } catch {
    // Fall back to initial preview state
  }
  return initialPreviewStore();
}

export function writePreviewStore(store: PreviewStore) {
  writeFileSync(stateFile, JSON.stringify(store, null, 2), "utf8");
}

export function savePreviewUpload(filename: string, buffer: Buffer): string {
  const dir = join(process.cwd(), "public", "uploads");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const target = join(dir, filename);
  writeFileSync(target, buffer);
  return `/uploads/${filename}`;
}
