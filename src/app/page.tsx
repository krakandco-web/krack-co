import { Storefront } from "../components/storefront";

import { loadCatalogue } from "../lib/server-catalogue";

import { newsletterOpen } from "../lib/supabase/server";
export const dynamic = "force-dynamic";

export default async function Home() {
  return (
    <Storefront
      page="home"
      catalogue={await loadCatalogue()}
      liveNewsletter={newsletterOpen}
    />
  );
}
