import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireAdmin } from "../../../lib/admin-auth";
import { reply, requestBody, sameOrigin } from "../../../lib/commerce-request";
import {
  readPreviewStore,
  writePreviewStore,
  type AdminProduct,
} from "../../../lib/preview-admin";
import { defaultSiteConfig, mergeSiteConfig, siteConfigSchema } from "../../../lib/site-config";
import { serviceDatabase } from "../../../lib/supabase/server";

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Slug must be lowercase letters, numbers, and hyphens.");

const imagePathSchema = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_/-]+[.](webp|png|jpe?g)$/, "Image path must be alphanumeric/slashes ending in .webp, .png, .jpg, or .jpeg.");

const operations = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("inventory"),
    variantId: z.uuid(),
    onHand: z.number().int().min(0).max(1000000),
  }),
  z.object({
    action: z.literal("fulfillment"),
    orderId: z.uuid(),
    supplierId: z.uuid(),
    status: z.enum(["processing", "shipped", "delivered"]),
    carrier: z.string().trim().max(100).optional(),
    tracking: z.string().trim().max(160).optional(),
  }),
  z.object({ action: z.literal("cod"), orderId: z.uuid() }),
  z.object({ action: z.literal("cancel_order"), orderId: z.uuid() }),

  z.object({
    action: z.literal("create_product"),
    name: z.string().trim().min(1).max(120),
    slug: slugSchema,
    description: z.string().trim().min(1).max(1000),
    categoryId: z.uuid(),
    collectionId: z.uuid().nullable().optional(),
    supplierId: z.uuid(),
    active: z.boolean(),
    featured: z.boolean(),
    sku: z.string().trim().min(1).max(60),
    packSize: z.string().trim().min(1).max(60),
    pricePaise: z.number().int().min(1).max(10000000),
    onHand: z.number().int().min(0).max(1000000),
    imagePath: imagePathSchema.optional(),
    imageUrl: z.string().trim().max(500).optional(),
    imageAlt: z.string().trim().max(200).optional(),
    images: z
      .array(
        z.object({
          path: imagePathSchema,
          url: z.string().trim().max(500).optional(),
          altText: z.string().trim().max(200).optional(),
        }),
      )
      .max(12)
      .optional(),
  }),
  z.object({
    action: z.literal("update_product"),
    id: z.uuid(),
    name: z.string().trim().min(1).max(120),
    slug: slugSchema,
    description: z.string().trim().min(1).max(1000),
    categoryId: z.uuid(),
    collectionId: z.uuid().nullable().optional(),
    supplierId: z.uuid(),
    active: z.boolean(),
    featured: z.boolean(),
  }),
  z.object({ action: z.literal("delete_product"), id: z.uuid() }),

  z.object({
    action: z.literal("upsert_variant"),
    id: z.uuid().optional(),
    productId: z.uuid(),
    sku: z.string().trim().min(1).max(60),
    packSize: z.string().trim().min(1).max(60),
    pricePaise: z.number().int().min(1).max(10000000),
    active: z.boolean(),
    displayOrder: z.number().int().min(0).max(999),
    onHand: z.number().int().min(0).max(1000000).optional(),
  }),
  z.object({ action: z.literal("delete_variant"), id: z.uuid() }),

  z.object({
    action: z.literal("add_product_image"),
    productId: z.uuid(),
    path: imagePathSchema,
    url: z.string().trim().max(500).optional(),
    altText: z.string().trim().min(1).max(200),
    displayOrder: z.number().int().min(0).max(99).optional(),
  }),
  z.object({
    action: z.literal("set_primary_product_image"),
    productId: z.uuid(),
    imageId: z.uuid(),
  }),
  z.object({ action: z.literal("delete_product_image"), id: z.uuid() }),

  z.object({
    action: z.literal("upsert_category"),
    id: z.uuid().optional(),
    slug: slugSchema,
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300),
    displayOrder: z.number().int().min(0).max(999),
    active: z.boolean(),
  }),
  z.object({ action: z.literal("delete_category"), id: z.uuid() }),

  z.object({
    action: z.literal("upsert_collection"),
    id: z.uuid().optional(),
    slug: slugSchema,
    name: z.string().trim().min(1).max(80),
    description: z.string().trim().max(300),
    active: z.boolean(),
  }),
  z.object({ action: z.literal("delete_collection"), id: z.uuid() }),

  z.object({
    action: z.literal("upsert_supplier"),
    id: z.uuid().optional(),
    name: z.string().trim().min(1).max(120),
    contactName: z.string().trim().max(120).nullable().optional(),
    email: z.string().trim().max(160).nullable().optional(),
    phone: z.string().trim().max(40).nullable().optional(),
    active: z.boolean(),
  }),
  z.object({ action: z.literal("delete_supplier"), id: z.uuid() }),

  z.object({
    action: z.literal("upsert_shipping_rate"),
    pinPrefix: z.string().trim().regex(/^[0-9]{1,6}$/, "PIN prefix must be 1 to 6 digits."),
    feePaise: z.number().int().min(0).max(100000),
    codEnabled: z.boolean(),
    active: z.boolean(),
  }),
  z.object({
    action: z.literal("delete_shipping_rate"),
    pinPrefix: z.string().trim().regex(/^[0-9]{1,6}$/),
  }),

  z.object({
    action: z.literal("update_site_config"),
    config: siteConfigSchema,
  }),
]);

export async function GET() {
  const access = await requireAdmin();
  if (!access) return reply({ error: "Administrator access required." }, 403);

  if (access.mode === "preview") {
    const store = readPreviewStore();
    const inventory = store.products.flatMap((p) =>
      p.product_variants.map((v) => ({
        variant_id: v.id,
        on_hand: v.inventory?.on_hand ?? 0,
        reserved: v.inventory?.reserved ?? 0,
        product_variants: {
          sku: v.sku,
          pack_size: v.pack_size,
          products: { name: p.name },
        },
      })),
    );
    return reply({
      previewMode: true,
      orders: [],
      inventory,
      products: store.products,
      categories: store.categories,
      collections: store.collections,
      suppliers: store.suppliers,
      shippingRates: store.shippingRates,
      siteConfig: store.siteConfig,
      newsletterSubscribers: [],
      contactMessages: [],
      auditLogs: store.auditLogs,
    });
  }

  const db = serviceDatabase();
  const [
    orders,
    inventory,
    products,
    categories,
    collections,
    suppliers,
    shippingRates,
    siteSettings,
    newsletter,
    contacts,
    auditLogs,
  ] = await Promise.all([
    db
      .from("orders")
      .select(
        "id,status,total_paise,payment_method,created_at,email,address,order_fulfillments(supplier_id,status,carrier,tracking_number,suppliers(name)),payments(status),order_items(variant_id,sku,product_name,pack_size,quantity,unit_price_paise)",
      )
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("inventory")
      .select(
        "variant_id,on_hand,reserved,product_variants(sku,pack_size,products(name))",
      )
      .order("variant_id")
      .limit(200),
    db
      .from("products")
      .select(
        "id,slug,name,description,category_id,collection_id,supplier_id,active,featured,product_images(id,path,alt_text,display_order),product_variants(id,sku,pack_size,price_paise,active,display_order,inventory(on_hand,reserved))",
      )
      .order("name"),
    db
      .from("categories")
      .select("id,slug,name,description,display_order,active")
      .order("display_order"),
    db
      .from("collections")
      .select("id,slug,name,description,active")
      .order("name"),
    db
      .from("suppliers")
      .select("id,name,contact_name,email,phone,active")
      .order("name"),
    db
      .from("shipping_rates")
      .select("pin_prefix,fee_paise,cod_enabled,active")
      .order("pin_prefix"),
    db
      .from("site_settings")
      .select("value")
      .eq("key", "storefront")
      .maybeSingle(),
    db
      .from("newsletter_subscribers")
      .select("email,consent_at")
      .order("consent_at", { ascending: false })
      .limit(200),
    db
      .from("contact_messages")
      .select("id,email,subject,message,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    db
      .from("admin_audit")
      .select("id,actor_id,operation,entity_id,detail,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (orders.error || inventory.error || products.error || categories.error) {
    return reply({ error: "Could not load store operations." }, 502);
  }

  const mappedProducts = (products.data ?? []).map((p) => ({
    ...p,
    product_images: (p.product_images ?? []).map((img) => ({
      ...img,
      url: db.storage.from("product-media").getPublicUrl(img.path).data.publicUrl,
    })),
  }));

  return reply({
    previewMode: false,
    orders: orders.data ?? [],
    inventory: inventory.data ?? [],
    products: mappedProducts,
    categories: categories.data ?? [],
    collections: collections.data ?? [],
    suppliers: suppliers.data ?? [],
    shippingRates: shippingRates.data ?? [],
    siteConfig: siteSettings.data?.value
      ? mergeSiteConfig(siteSettings.data.value)
      : defaultSiteConfig,
    newsletterSubscribers: newsletter.data ?? [],
    contactMessages: contacts.data ?? [],
    auditLogs: auditLogs.data ?? [],
  });
}

async function handlePreviewMutation(
  op: z.infer<typeof operations>,
  actorId: string,
) {
  const store = readPreviewStore();
  const log = (operation: string, entityId: string, detail: Record<string, unknown>) => {
    store.auditLogs.unshift({
      id: randomUUID(),
      actor_id: actorId,
      operation,
      entity_id: entityId,
      detail,
      created_at: new Date().toISOString(),
    });
    store.auditLogs = store.auditLogs.slice(0, 100);
  };

  switch (op.action) {
    case "inventory": {
      for (const product of store.products) {
        const variant = product.product_variants.find((v) => v.id === op.variantId);
        if (variant) {
          const reserved = variant.inventory?.reserved ?? 0;
          if (op.onHand < reserved) {
            return reply({ error: "On-hand stock cannot be below reserved stock." }, 409);
          }
          variant.inventory = { on_hand: op.onHand, reserved };
          log("inventory", op.variantId, { on_hand: op.onHand });
          writePreviewStore(store);
          return reply({ ok: true });
        }
      }
      return reply({ error: "Variant not found." }, 404);
    }
    case "create_product": {
      if (store.products.some((p) => p.slug === op.slug)) {
        return reply({ error: "A product with that slug already exists." }, 409);
      }
      const productId = randomUUID();
      const variantId = randomUUID();
      const queuedImages =
        op.images && op.images.length > 0
          ? op.images
          : op.imagePath
            ? [{ path: op.imagePath, url: op.imageUrl, altText: op.imageAlt }]
            : [];
      const newProduct: AdminProduct = {
        id: productId,
        slug: op.slug,
        name: op.name,
        description: op.description,
        category_id: op.categoryId,
        collection_id: op.collectionId ?? null,
        supplier_id: op.supplierId,
        active: op.active,
        featured: op.featured,
        product_images: queuedImages.map((img, index) => ({
          id: randomUUID(),
          path: img.path,
          alt_text: img.altText || op.name,
          display_order: index,
          url: img.url,
        })),
        product_variants: [
          {
            id: variantId,
            sku: op.sku,
            pack_size: op.packSize,
            price_paise: op.pricePaise,
            active: true,
            display_order: 0,
            inventory: { on_hand: op.onHand, reserved: 0 },
          },
        ],
      };
      store.products.push(newProduct);
      log("create_product", productId, { slug: op.slug });
      writePreviewStore(store);
      return reply({ ok: true, id: productId });
    }
    case "update_product": {
      const product = store.products.find((p) => p.id === op.id);
      if (!product) return reply({ error: "Product not found." }, 404);
      Object.assign(product, {
        name: op.name,
        slug: op.slug,
        description: op.description,
        category_id: op.categoryId,
        collection_id: op.collectionId ?? null,
        supplier_id: op.supplierId,
        active: op.active,
        featured: op.featured,
      });
      log("update_product", op.id, { slug: op.slug });
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_product": {
      store.products = store.products.filter((p) => p.id !== op.id);
      log("delete_product", op.id, {});
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "upsert_variant": {
      const product = store.products.find((p) => p.id === op.productId);
      if (!product) return reply({ error: "Product not found." }, 404);
      const existing = op.id
        ? product.product_variants.find((v) => v.id === op.id)
        : undefined;
      if (existing) {
        existing.sku = op.sku;
        existing.pack_size = op.packSize;
        existing.price_paise = op.pricePaise;
        existing.active = op.active;
        existing.display_order = op.displayOrder;
        if (op.onHand !== undefined) {
          existing.inventory = {
            on_hand: op.onHand,
            reserved: existing.inventory?.reserved ?? 0,
          };
        }
      } else {
        product.product_variants.push({
          id: op.id ?? randomUUID(),
          sku: op.sku,
          pack_size: op.packSize,
          price_paise: op.pricePaise,
          active: op.active,
          display_order: op.displayOrder,
          inventory: { on_hand: op.onHand ?? 0, reserved: 0 },
        });
      }
      log("upsert_variant", op.productId, { sku: op.sku });
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_variant": {
      for (const product of store.products) {
        product.product_variants = product.product_variants.filter(
          (v) => v.id !== op.id,
        );
      }
      log("delete_variant", op.id, {});
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "add_product_image": {
      const product = store.products.find((p) => p.id === op.productId);
      if (!product) return reply({ error: "Product not found." }, 404);
      const nextOrder =
        product.product_images.reduce(
          (max, img) => Math.max(max, img.display_order),
          -1,
        ) + 1;
      product.product_images.push({
        id: randomUUID(),
        path: op.path,
        alt_text: op.altText,
        display_order: op.displayOrder ?? nextOrder,
        url: op.url,
      });
      log("add_product_image", op.productId, { path: op.path });
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "set_primary_product_image": {
      const product = store.products.find((p) => p.id === op.productId);
      if (!product) return reply({ error: "Product not found." }, 404);
      const minOrder = product.product_images.reduce(
        (min, img) => Math.min(min, img.display_order),
        0,
      );
      const target = product.product_images.find((img) => img.id === op.imageId);
      if (!target) return reply({ error: "Image not found." }, 404);
      target.display_order = minOrder - 1;
      product.product_images.sort((a, b) => a.display_order - b.display_order);
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_product_image": {
      for (const product of store.products) {
        product.product_images = product.product_images.filter(
          (img) => img.id !== op.id,
        );
      }
      log("delete_product_image", op.id, {});
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "upsert_category": {
      const existing = op.id
        ? store.categories.find((c) => c.id === op.id)
        : undefined;
      if (existing) {
        Object.assign(existing, {
          slug: op.slug,
          name: op.name,
          description: op.description,
          display_order: op.displayOrder,
          active: op.active,
        });
      } else {
        store.categories.push({
          id: randomUUID(),
          slug: op.slug,
          name: op.name,
          description: op.description,
          display_order: op.displayOrder,
          active: op.active,
        });
      }
      log("upsert_category", op.id ?? op.slug, { slug: op.slug });
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_category": {
      store.categories = store.categories.filter((c) => c.id !== op.id);
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "upsert_collection": {
      const existing = op.id
        ? store.collections.find((c) => c.id === op.id)
        : undefined;
      if (existing) {
        Object.assign(existing, {
          slug: op.slug,
          name: op.name,
          description: op.description,
          active: op.active,
        });
      } else {
        store.collections.push({
          id: randomUUID(),
          slug: op.slug,
          name: op.name,
          description: op.description,
          active: op.active,
        });
      }
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_collection": {
      store.collections = store.collections.filter((c) => c.id !== op.id);
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "upsert_supplier": {
      const existing = op.id
        ? store.suppliers.find((s) => s.id === op.id)
        : undefined;
      if (existing) {
        Object.assign(existing, {
          name: op.name,
          contact_name: op.contactName ?? null,
          email: op.email ?? null,
          phone: op.phone ?? null,
          active: op.active,
        });
      } else {
        store.suppliers.push({
          id: randomUUID(),
          name: op.name,
          contact_name: op.contactName ?? null,
          email: op.email ?? null,
          phone: op.phone ?? null,
          active: op.active,
        });
      }
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_supplier": {
      store.suppliers = store.suppliers.filter((s) => s.id !== op.id);
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "upsert_shipping_rate": {
      const existing = store.shippingRates.find(
        (r) => r.pin_prefix === op.pinPrefix,
      );
      if (existing) {
        existing.fee_paise = op.feePaise;
        existing.cod_enabled = op.codEnabled;
        existing.active = op.active;
      } else {
        store.shippingRates.push({
          pin_prefix: op.pinPrefix,
          fee_paise: op.feePaise,
          cod_enabled: op.codEnabled,
          active: op.active,
        });
      }
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "delete_shipping_rate": {
      store.shippingRates = store.shippingRates.filter(
        (r) => r.pin_prefix !== op.pinPrefix,
      );
      writePreviewStore(store);
      return reply({ ok: true });
    }
    case "update_site_config": {
      store.siteConfig = op.config;
      log("update_site_config", "00000000-0000-4000-8000-000000000000", {
        updated: true,
      });
      writePreviewStore(store);
      return reply({ ok: true });
    }
    default:
      return reply(
        { error: "Orders and payments require a live Supabase connection." },
        409,
      );
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return reply({ error: "Invalid origin." }, 403);
  const access = await requireAdmin();
  if (!access) return reply({ error: "Administrator access required." }, 403);

  const parsed = operations.safeParse(await requestBody(request, 65536));
  if (!parsed.success) {
    return reply(
      { error: parsed.error.issues[0]?.message ?? "Invalid operation." },
      400,
    );
  }
  const op = parsed.data;

  if (access.mode === "preview") {
    return handlePreviewMutation(op, access.actorId);
  }

  const db = serviceDatabase();
  const actor = access.actorId;
  const audit = (operation: string, entityId: string, detail: Record<string, unknown>) =>
    db.from("admin_audit").insert({
      actor_id: actor,
      operation,
      entity_id: entityId,
      detail,
    });

  switch (op.action) {
    case "inventory": {
      const result = await db.rpc("adjust_inventory", {
        p_actor: actor,
        p_variant: op.variantId,
        p_on_hand: op.onHand,
      });
      return result.error
        ? reply(
            { error: "The inventory update was rejected. Check reserved stock." },
            409,
          )
        : reply({ ok: true });
    }
    case "cod": {
      const result = await db.rpc("record_cod_collection", {
        p_actor: actor,
        p_order: op.orderId,
      });
      return result.error
        ? reply({ error: "Could not record COD payment." }, 409)
        : reply({ ok: true });
    }
    case "fulfillment": {
      const result = await db.rpc("update_fulfillment", {
        p_actor: actor,
        p_order: op.orderId,
        p_supplier: op.supplierId,
        p_status: op.status,
        p_carrier: op.carrier || null,
        p_tracking: op.tracking || null,
      });
      return result.error
        ? reply(
            {
              error:
                "The fulfillment update was rejected. Check order state or tracking details.",
            },
            409,
          )
        : reply({ ok: true });
    }
    case "cancel_order": {
      const result = await db.rpc("cancel_unpaid_order", {
        p_order: op.orderId,
      });
      if (result.error) {
        return reply({ error: "Could not cancel unpaid order." }, 409);
      }
      await audit("cancel_order", op.orderId, {});
      return reply({ ok: true });
    }
    case "create_product": {
      const { data: prod, error: prodErr } = await db
        .from("products")
        .insert({
          slug: op.slug,
          name: op.name,
          description: op.description,
          category_id: op.categoryId,
          collection_id: op.collectionId ?? null,
          supplier_id: op.supplierId,
          active: op.active,
          featured: op.featured,
        })
        .select("id")
        .single();
      if (prodErr || !prod) {
        return reply({ error: prodErr?.message ?? "Could not create product." }, 409);
      }
      const { data: variant, error: varErr } = await db
        .from("product_variants")
        .insert({
          product_id: prod.id,
          sku: op.sku,
          pack_size: op.packSize,
          price_paise: op.pricePaise,
          active: true,
          display_order: 0,
        })
        .select("id")
        .single();
      if (varErr || !variant) {
        return reply({ error: varErr?.message ?? "Product created, but variant failed." }, 409);
      }
      await db.from("inventory").insert({ variant_id: variant.id, on_hand: op.onHand });
      const queuedImages =
        op.images && op.images.length > 0
          ? op.images
          : op.imagePath
            ? [{ path: op.imagePath, altText: op.imageAlt }]
            : [];
      if (queuedImages.length > 0) {
        await db.from("product_images").insert(
          queuedImages.map((img, index) => ({
            product_id: prod.id,
            path: img.path,
            alt_text: img.altText || op.name,
            display_order: index,
          })),
        );
      }
      await audit("create_product", prod.id, { slug: op.slug });
      return reply({ ok: true, id: prod.id });
    }
    case "update_product": {
      const { error } = await db
        .from("products")
        .update({
          slug: op.slug,
          name: op.name,
          description: op.description,
          category_id: op.categoryId,
          collection_id: op.collectionId ?? null,
          supplier_id: op.supplierId,
          active: op.active,
          featured: op.featured,
        })
        .eq("id", op.id);
      if (error) return reply({ error: error.message }, 409);
      await audit("update_product", op.id, { slug: op.slug });
      return reply({ ok: true });
    }
    case "delete_product": {
      const { error } = await db.from("products").delete().eq("id", op.id);
      if (error) {
        return reply(
          { error: "Cannot delete product with existing orders; deactivate it instead." },
          409,
        );
      }
      await audit("delete_product", op.id, {});
      return reply({ ok: true });
    }
    case "upsert_variant": {
      if (op.id) {
        const { error } = await db
          .from("product_variants")
          .update({
            sku: op.sku,
            pack_size: op.packSize,
            price_paise: op.pricePaise,
            active: op.active,
            display_order: op.displayOrder,
          })
          .eq("id", op.id);
        if (error) return reply({ error: error.message }, 409);
        if (op.onHand !== undefined) {
          await db.rpc("adjust_inventory", {
            p_actor: actor,
            p_variant: op.id,
            p_on_hand: op.onHand,
          });
        }
        await audit("update_variant", op.id, { sku: op.sku });
        return reply({ ok: true });
      }
      const { data, error } = await db
        .from("product_variants")
        .insert({
          product_id: op.productId,
          sku: op.sku,
          pack_size: op.packSize,
          price_paise: op.pricePaise,
          active: op.active,
          display_order: op.displayOrder,
        })
        .select("id")
        .single();
      if (error || !data) return reply({ error: error?.message ?? "Could not add variant." }, 409);
      await db.from("inventory").insert({ variant_id: data.id, on_hand: op.onHand ?? 0 });
      await audit("create_variant", data.id, { sku: op.sku });
      return reply({ ok: true });
    }
    case "delete_variant": {
      const { error } = await db.from("product_variants").delete().eq("id", op.id);
      if (error) {
        return reply({ error: "Cannot delete variant referenced by orders; deactivate it instead." }, 409);
      }
      await audit("delete_variant", op.id, {});
      return reply({ ok: true });
    }
    case "add_product_image": {
      const { data: existingImgs } = await db
        .from("product_images")
        .select("display_order")
        .eq("product_id", op.productId)
        .order("display_order", { ascending: false })
        .limit(1);
      const nextOrder = (existingImgs?.[0]?.display_order ?? -1) + 1;
      const { error } = await db.from("product_images").insert({
        product_id: op.productId,
        path: op.path,
        alt_text: op.altText,
        display_order: op.displayOrder ?? nextOrder,
      });
      if (error) return reply({ error: error.message }, 409);
      await audit("add_product_image", op.productId, { path: op.path });
      return reply({ ok: true });
    }
    case "set_primary_product_image": {
      const { data: existingImgs } = await db
        .from("product_images")
        .select("display_order")
        .eq("product_id", op.productId)
        .order("display_order", { ascending: true })
        .limit(1);
      const minOrder = existingImgs?.[0]?.display_order ?? 0;
      const { error } = await db
        .from("product_images")
        .update({ display_order: minOrder - 1 })
        .eq("id", op.imageId)
        .eq("product_id", op.productId);
      if (error) return reply({ error: error.message }, 409);
      await audit("set_primary_product_image", op.productId, { imageId: op.imageId });
      return reply({ ok: true });
    }
    case "delete_product_image": {
      const { error } = await db.from("product_images").delete().eq("id", op.id);
      if (error) return reply({ error: error.message }, 409);
      await audit("delete_product_image", op.id, {});
      return reply({ ok: true });
    }
    case "upsert_category": {
      const payload = {
        slug: op.slug,
        name: op.name,
        description: op.description,
        display_order: op.displayOrder,
        active: op.active,
      };
      const { error } = op.id
        ? await db.from("categories").update(payload).eq("id", op.id)
        : await db.from("categories").insert(payload);
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "delete_category": {
      const { error } = await db.from("categories").delete().eq("id", op.id);
      if (error) return reply({ error: "Category is in use by products." }, 409);
      return reply({ ok: true });
    }
    case "upsert_collection": {
      const payload = {
        slug: op.slug,
        name: op.name,
        description: op.description,
        active: op.active,
      };
      const { error } = op.id
        ? await db.from("collections").update(payload).eq("id", op.id)
        : await db.from("collections").insert(payload);
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "delete_collection": {
      const { error } = await db.from("collections").delete().eq("id", op.id);
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "upsert_supplier": {
      const payload = {
        name: op.name,
        contact_name: op.contactName ?? null,
        email: op.email ?? null,
        phone: op.phone ?? null,
        active: op.active,
      };
      const { error } = op.id
        ? await db.from("suppliers").update(payload).eq("id", op.id)
        : await db.from("suppliers").insert(payload);
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "delete_supplier": {
      const { error } = await db.from("suppliers").delete().eq("id", op.id);
      if (error) return reply({ error: "Supplier is in use by products or orders." }, 409);
      return reply({ ok: true });
    }
    case "upsert_shipping_rate": {
      const { error } = await db.from("shipping_rates").upsert({
        pin_prefix: op.pinPrefix,
        fee_paise: op.feePaise,
        cod_enabled: op.codEnabled,
        active: op.active,
      });
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "delete_shipping_rate": {
      const { error } = await db
        .from("shipping_rates")
        .delete()
        .eq("pin_prefix", op.pinPrefix);
      if (error) return reply({ error: error.message }, 409);
      return reply({ ok: true });
    }
    case "update_site_config": {
      const { error } = await db.from("site_settings").upsert({
        key: "storefront",
        value: op.config,
        updated_at: new Date().toISOString(),
      });
      if (error) return reply({ error: error.message }, 409);
      await audit("update_site_config", "00000000-0000-4000-8000-000000000000", {
        updated: true,
      });
      return reply({ ok: true });
    }
  }
}
