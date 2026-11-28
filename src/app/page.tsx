import { Storefront } from "../components/storefront";
import { loadCatalogue, loadSiteConfig } from "../lib/server-catalogue";
import { newsletterOpen } from "../lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [catalogue, siteConfig] = await Promise.all([
    loadCatalogue(),
    loadSiteConfig(),
  ]);
  return (
    <Storefront
      page="home"
      catalogue={catalogue}
      siteConfig={siteConfig}
      liveNewsletter={newsletterOpen}
    />
  );
}
