import "server-only";
import { products, type Product } from "./catalogue";
import { publicDatabase, supabaseConfigured } from "./supabase/server";

export async function loadCatalogue(): Promise<readonly Product[]> {
  if (!supabaseConfigured) return products;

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
  if (error)
    throw new Error("Could not load the product catalogue", { cause: error });

  return data.flatMap((row) => {
    const category = row.category as unknown as { name: string };
    const variants = row.product_variants.toSorted(
      (a, b) => a.display_order - b.display_order,
    );
    const first = variants[0];
    if (!first) return [];
    const media = row.product_images.toSorted(
      (a, b) => a.display_order - b.display_order,
    )[0];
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
        image: media
          ? database.storage.from("product-media").getPublicUrl(media.path).data
              .publicUrl
          : undefined,
        imageAlt: media?.alt_text,
      },
    ];
  });
}
