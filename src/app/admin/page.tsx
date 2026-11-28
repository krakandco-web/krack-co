"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EngagementTab } from "../../components/admin/engagement-tab";
import { OperationsTab } from "../../components/admin/operations-tab";
import { ProductsTab } from "../../components/admin/products-tab";
import { SiteImagesTab } from "../../components/admin/site-images-tab";
import { TaxonomyTab } from "../../components/admin/taxonomy-tab";
import { adminRequest, type AdminData } from "../../components/admin/types";
import { money } from "../../lib/catalogue";

type TabKey =
  | "products"
  | "site"
  | "operations"
  | "taxonomy"
  | "shipping";

const tabs: { key: TabKey; label: string }[] = [
  { key: "products", label: "Products & Media" },
  { key: "site", label: "Website Images & Content" },
  { key: "operations", label: "Orders & Inventory" },
  { key: "taxonomy", label: "Categories & Suppliers" },
  { key: "shipping", label: "Shipping, Newsletter & Logs" },
];

export default function AdminPage() {
  const [data, setData] = useState<AdminData>();
  const [tab, setTab] = useState<TabKey>("products");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    adminRequest<AdminData>()
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function save(body: unknown, successMessage = "Changes saved.") {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      await adminRequest(body);
      setData(await adminRequest<AdminData>());
      setMessage(successMessage);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The operation failed.");
    } finally {
      setBusy(false);
    }
  }

  const totalRevenue = (data?.orders ?? [])
    .filter((o) => o.status !== "cancelled")
    .reduce((sum, o) => sum + o.total_paise, 0);
  const lowStockCount = (data?.inventory ?? []).filter(
    (i) => i.on_hand - i.reserved <= 5,
  ).length;

  return (
    <main className="section shell admin-page">
      <div className="admin-topbar">
        <div>
          <nav className="admin-breadcrumbs" aria-label="Admin navigation">
            <Link href="/">← Storefront</Link>
            <Link href="/shop">Shop</Link>
            <Link href="/account">Account</Link>
          </nav>
          <h1>KRAK&amp;CO. Admin</h1>
        </div>
        {data && (
          <span className="admin-badge">
            {data.previewMode
              ? "Local Preview Mode"
              : "Live Supabase Connected"}
          </span>
        )}
      </div>

      {message && (
        <p role="status" className="admin-banner success">
          {message}
        </p>
      )}
      {error && (
        <div className="admin-stack">
          <p role="alert" className="admin-banner error">
            {error}
          </p>
          <div className="actions">
            <Link href="/account" className="button primary">
              Sign In at Account →
            </Link>
          </div>
        </div>
      )}
      {!data && !error && <p role="status">Loading store control center…</p>}

      {data && (
        <>
          <section className="admin-kpi-grid" aria-label="Store summary">
            <div className="admin-kpi">
              <small>Products</small>
              <strong>{data.products.length}</strong>
            </div>
            <div className="admin-kpi">
              <small>Active SKUs</small>
              <strong>{data.inventory.length}</strong>
            </div>
            <div className="admin-kpi">
              <small>Low Stock Alerts</small>
              <strong>{lowStockCount}</strong>
            </div>
            <div className="admin-kpi">
              <small>Orders</small>
              <strong>{data.orders.length}</strong>
            </div>
            <div className="admin-kpi">
              <small>Gross Revenue</small>
              <strong>{money(totalRevenue)}</strong>
            </div>
          </section>

          <div className="filters admin-tabs" role="group" aria-label="Admin sections">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-pressed={tab === item.key}
                onClick={() => setTab(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === "products" && (
            <ProductsTab data={data} busy={busy} onSave={save} />
          )}
          {tab === "site" && (
            <SiteImagesTab
              key={JSON.stringify(data.siteConfig)}
              initialConfig={data.siteConfig}
              busy={busy}
              onSave={save}
            />
          )}
          {tab === "operations" && (
            <OperationsTab data={data} busy={busy} onSave={save} />
          )}
          {tab === "taxonomy" && (
            <TaxonomyTab data={data} busy={busy} onSave={save} />
          )}
          {tab === "shipping" && (
            <EngagementTab data={data} busy={busy} onSave={save} />
          )}
        </>
      )}
    </main>
  );
}
