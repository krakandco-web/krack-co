import { notFound } from "next/navigation";
import { Storefront } from "../../components/storefront";
import { loadCatalogue, loadSiteConfig } from "../../lib/server-catalogue";
import {
  checkoutOpen,
  newsletterOpen,
  razorpayConfigured,
  supabaseConfigured,
} from "../../lib/supabase/server";

export const dynamic = "force-dynamic";

const pages = [
  "shop",
  "our-story",
  "help",
  "cart",
  "checkout",
  "account",
] as const;

export default async function Section({
  params,
  searchParams,
}: {
  params: Promise<{ route: string[] }>;
  searchParams: Promise<{ range?: string | string[]; q?: string | string[] }>;
}) {
  const { route } = await params;
  const [section, slug] = route;
  const page = pages.find((item) => item === section);
  if (
    !(page && route.length === 1) &&
    !(section === "products" && route.length === 2)
  )
    notFound();
  const [catalogue, siteConfig] = await Promise.all([
    loadCatalogue(),
    loadSiteConfig(),
  ]);
  if (section === "products" && route.length === 2) {
    const product = catalogue.find((item) => item.slug === slug);
    if (product)
      return (
        <Storefront
          page="product"
          product={product}
          catalogue={catalogue}
          siteConfig={siteConfig}
          liveNewsletter={newsletterOpen}
        />
      );
  }
  if (page === "shop" && route.length === 1) {
    const { range, q } = await searchParams;
    const initialQuery = typeof q === "string" ? q.trim().slice(0, 120) : "";
    const initialCollection =
      range === "crunchy"
        ? "Crunchy"
        : range === "sweet"
          ? "Brownies & Sweets"
          : "All Products";
    return (
      <Storefront
        key={JSON.stringify([initialCollection, initialQuery])}
        page={page}
        catalogue={catalogue}
        siteConfig={siteConfig}
        liveNewsletter={newsletterOpen}
        initialCollection={initialCollection}
        initialQuery={initialQuery}
      />
    );
  }
  if (page && route.length === 1)
    return (
      <Storefront
        page={page}
        catalogue={catalogue}
        siteConfig={siteConfig}
        liveNewsletter={newsletterOpen}
        liveAccount={supabaseConfigured}
        liveCheckout={checkoutOpen}
        onlinePayments={razorpayConfigured}
      />
    );
  notFound();
}
