import "server-only";
import { products, type Product } from "./catalogue";
import { readPreviewStore } from "./preview-admin";
import { defaultSiteConfig, mergeSiteConfig, type SiteConfig } from "./site-config";
import { publicDatabase, supabaseConfigured } from "./supabase/server";

export async function loadCatalogue(): Promise<readonly Product[]> {
  if (!supabaseConfigured) {
    if (process.env.NODE_ENV !== "production") {
      const store = readPreviewStore();
      return store.products
        .filter((row) => row.active)
        .flatMap((row) => {
          const category = store.categories.find((c) => c.id === row.category_id && c.active);
          if (!category) return [];
          const variants = [...row.product_variants]
            .filter((v) => v.active)
            .sort((a, b) => a.display_order - b.display_order);
          const first = variants[0];
          if (!first) return [];
          const sortedMedia = [...row.product_images].sort(
            (a, b) => a.display_order - b.display_order,
          );
          const gallery = sortedMedia.flatMap((media) => {
            const url =
              media.url ??
              (media.path ? `/uploads/${media.path.split("/").pop()}` : "");
            return url ? [{ url, alt: media.alt_text || row.name }] : [];
          });
          const preview = products.find((item) => item.slug === row.slug);
          return [
            {
              slug: row.slug,
              name: row.name,
              description: row.description,
              collection: category.name,
              price: first.price_paise,
              size: first.pack_size,
              featured: row.featured,
              variantId: first.id,
              variants: variants.map((item) => ({
                id: item.id,
                size: item.pack_size,
                price: item.price_paise,
              })),
              x: preview?.x,
              image: gallery[0]?.url,
              imageAlt: gallery[0]?.alt,
              images: gallery,
            },
          ];
        });
    }
    return products;
  }

  try {
    const database = publicDatabase();
    const { data, error } = await database
      .from("products")
      .select(
        "slug,name,description,featured,category:categories!inner(name),product_images(path,alt_text,display_order),product_variants(id,pack_size,price_paise,display_order)",
      )
      .eq("active", true)
      .eq("category.active", true)
      .eq("product_variants.active", true)
      .order("name");
    if (error) {
      console.error("Could not load the product catalogue from Supabase:", error);
      return products;
    }

    return data.flatMap((row) => {
      const category = row.category as unknown as { name: string };
      const variants = [...(row.product_variants ?? [])].sort(
        (a, b) => a.display_order - b.display_order,
      );
      const first = variants[0];
      if (!first) return [];
      const sortedMedia = [...(row.product_images ?? [])].sort(
        (a, b) => a.display_order - b.display_order,
      );
      const gallery = sortedMedia.map((media) => ({
        url: database.storage.from("product-media").getPublicUrl(media.path)
          .data.publicUrl,
        alt: media.alt_text || row.name,
      }));
      const preview = products.find((item) => item.slug === row.slug);
      return [
        {
          slug: row.slug,
          name: row.name,
          description: row.description,
          collection: category.name,
          price: first.price_paise,
          size: first.pack_size,
          featured: row.featured,
          variantId: first.id,
          variants: variants.map((item) => ({
            id: item.id,
            size: item.pack_size,
            price: item.price_paise,
          })),
          x: preview?.x,
          image: gallery[0]?.url,
          imageAlt: gallery[0]?.alt,
          images: gallery,
        },
      ];
    });
  } catch (err) {
    console.error("Could not load the product catalogue from Supabase:", err);
    return products;
  }
}

export async function loadSiteConfig(): Promise<SiteConfig> {
  if (!supabaseConfigured) {
    if (process.env.NODE_ENV !== "production") {
      return readPreviewStore().siteConfig;
    }
    return defaultSiteConfig;
  }

  try {
    const database = publicDatabase();
    const { data, error } = await database
      .from("site_settings")
      .select("value")
      .eq("key", "storefront")
      .maybeSingle();
    if (error || !data) return defaultSiteConfig;
    return mergeSiteConfig(data.value);
  } catch {
    return defaultSiteConfig;
  }
}
