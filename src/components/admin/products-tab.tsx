"use client";

import { useState } from "react";
import { money } from "../../lib/catalogue";
import {
  slugify,
  uploadAdminImage,
  type AdminData,
  type AdminProduct,
} from "./types";

type QueuedImage = {
  path: string;
  url: string;
  altText: string;
};

export function ProductsTab({
  data,
  busy,
  onSave,
}: {
  data: AdminData;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState(data.categories[0]?.id ?? "");
  const [collectionId, setCollectionId] = useState("");
  const [supplierId, setSupplierId] = useState(data.suppliers[0]?.id ?? "");
  const [sku, setSku] = useState("");
  const [packSize, setPackSize] = useState("200 g");
  const [priceRupees, setPriceRupees] = useState("249");
  const [onHand, setOnHand] = useState("25");
  const [active, setActive] = useState(true);
  const [featured, setFeatured] = useState(true);
  const [queuedImages, setQueuedImages] = useState<QueuedImage[]>([]);
  const [uploadingNew, setUploadingNew] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [filter, setFilter] = useState("");

  async function handleMultiUploadForNew(files: FileList | null) {
    if (!files || !files.length) return;
    setUploadingNew(true);
    setUploadError("");
    try {
      const uploaded: QueuedImage[] = [];
      for (const file of Array.from(files)) {
        const res = await uploadAdminImage(file, "product-media");
        uploaded.push({
          path: res.path,
          url: res.publicUrl,
          altText: name || file.name.replace(/\.[^.]+$/, ""),
        });
      }
      setQueuedImages((prev) => [...prev, ...uploaded].slice(0, 12));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingNew(false);
    }
  }

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const resolvedCategory = categoryId || data.categories[0]?.id;
    const resolvedSupplier = supplierId || data.suppliers[0]?.id;
    if (!resolvedCategory || !resolvedSupplier) return;

    await onSave(
      {
        action: "create_product",
        name,
        slug: slug || slugify(name),
        description,
        categoryId: resolvedCategory,
        collectionId: collectionId || null,
        supplierId: resolvedSupplier,
        active,
        featured,
        sku,
        packSize,
        pricePaise: Math.round(Number(priceRupees) * 100),
        onHand: Math.trunc(Number(onHand)),
        images: queuedImages.map((img) => ({
          path: img.path,
          url: img.url,
          altText: img.altText || name,
        })),
      },
      `Created product "${name}".`,
    );
    setName("");
    setSlug("");
    setDescription("");
    setSku("");
    setQueuedImages([]);
  }

  const filteredProducts = data.products.filter((p) => {
    const q = filter.trim().toLowerCase();
    return !q || p.name.toLowerCase().includes(q) || p.slug.includes(q);
  });

  return (
    <div className="admin-stack">
      <details className="account-card" open>
        <summary className="admin-summary">
          <h2>Add New Product</h2>
        </summary>
        {!data.categories.length || !data.suppliers.length ? (
          <p className="admin-muted">
            Create at least one active Category and Supplier in the Categories &amp;
            Suppliers tab before adding products.
          </p>
        ) : (
          <form className="admin-form-grid" onSubmit={handleCreate}>
            <label>
              Product Name
              <input
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slug) setSlug(slugify(val));
                }}
                placeholder="e.g. Masala Cashews"
              />
            </label>
            <label>
              URL Slug
              <input
                required
                value={slug}
                pattern="^[a-z0-9]+(-[a-z0-9]+)*$"
                onChange={(e) => setSlug(slugify(e.target.value))}
                placeholder="masala-cashews"
              />
            </label>
            <label className="admin-col-span-2">
              Description
              <textarea
                required
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Crisp roasted cashews tossed in house spices."
              />
            </label>
            <label>
              Category
              <select
                value={categoryId || data.categories[0]?.id || ""}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {data.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Collection (optional)
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
              >
                <option value="">None</option>
                {data.collections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Supplier
              <select
                value={supplierId || data.suppliers[0]?.id || ""}
                onChange={(e) => setSupplierId(e.target.value)}
              >
                {data.suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Initial SKU
              <input
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="KRAK-CAS-200"
              />
            </label>
            <label>
              Pack Size
              <input
                required
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
                placeholder="200 g"
              />
            </label>
            <label>
              Price (₹ INR)
              <input
                required
                type="number"
                min={1}
                step="0.01"
                value={priceRupees}
                onChange={(e) => setPriceRupees(e.target.value)}
              />
            </label>
            <label>
              Initial Stock
              <input
                required
                type="number"
                min={0}
                value={onHand}
                onChange={(e) => setOnHand(e.target.value)}
              />
            </label>
            <div className="admin-checkboxes">
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                />
                Published (Active)
              </label>
              <label className="admin-checkbox">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                Featured on Home
              </label>
            </div>
            <div className="admin-col-span-2 admin-stack">
              <div className="admin-section-header">
                <strong>Product Images ({queuedImages.length}/12)</strong>
                <label className="button secondary admin-upload-btn">
                  {uploadingNew ? "Uploading…" : "+ Upload Images (Select Multiple)"}
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    disabled={uploadingNew}
                    hidden
                    onChange={(e) => {
                      void handleMultiUploadForNew(e.target.files);
                      e.target.value = "";
                    }}
                  />
                </label>
              </div>
              {uploadError && <small className="admin-error">{uploadError}</small>}
              {queuedImages.length > 0 && (
                <div className="admin-media-strip">
                  {queuedImages.map((img, index) => (
                    <div key={`${img.path}-${index}`} className="admin-media-tile">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt={img.altText} />
                      <small>{index === 0 ? "Primary" : `Image ${index + 1}`}</small>
                      <input
                        type="text"
                        value={img.altText}
                        aria-label={`Alt text for image ${index + 1}`}
                        onChange={(e) =>
                          setQueuedImages((prev) =>
                            prev.map((item, i) =>
                              i === index ? { ...item, altText: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Alt text"
                      />
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() =>
                          setQueuedImages((prev) => prev.filter((_, i) => i !== index))
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="actions admin-col-span-2">
              <button className="button primary" disabled={busy || uploadingNew}>
                Create Product
              </button>
            </div>
          </form>
        )}
      </details>

      <section className="account-card">
        <div className="admin-section-header">
          <h2>Products ({filteredProducts.length})</h2>
          <input
            type="search"
            className="admin-search"
            placeholder="Filter products…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        <div className="admin-stack">
          {filteredProducts.map((product) => (
            <ProductEditorCard
              key={product.id}
              product={product}
              data={data}
              busy={busy}
              onSave={onSave}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function ProductEditorCard({
  product,
  data,
  busy,
  onSave,
}: {
  product: AdminProduct;
  data: AdminData;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [name, setName] = useState(product.name);
  const [slug, setSlug] = useState(product.slug);
  const [description, setDescription] = useState(product.description);
  const [categoryId, setCategoryId] = useState(product.category_id);
  const [collectionId, setCollectionId] = useState(product.collection_id ?? "");
  const [supplierId, setSupplierId] = useState(product.supplier_id);
  const [active, setActive] = useState(product.active);
  const [featured, setFeatured] = useState(product.featured);

  const [newSku, setNewSku] = useState("");
  const [newSize, setNewSize] = useState("");
  const [newPrice, setNewPrice] = useState("249");
  const [newStock, setNewStock] = useState("20");

  const [uploadingImages, setUploadingImages] = useState(false);
  const [imageError, setImageError] = useState("");

  const primaryPrice = product.product_variants[0]?.price_paise ?? 0;
  const sortedImages = [...product.product_images].sort(
    (a, b) => a.display_order - b.display_order,
  );

  async function handleAddMultipleImages(files: FileList | null) {
    if (!files || !files.length) return;
    setUploadingImages(true);
    setImageError("");
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadAdminImage(file, "product-media");
        await onSave(
          {
            action: "add_product_image",
            productId: product.id,
            path: uploaded.path,
            url: uploaded.publicUrl,
            altText: product.name,
          },
          `Added image(s) to "${product.name}".`,
        );
      }
    } catch (err) {
      setImageError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploadingImages(false);
    }
  }

  return (
    <details className="admin-product-card">
      <summary>
        <span>
          <strong>{product.name}</strong>{" "}
          <small>
            · /{product.slug} · {money(primaryPrice)} ·{" "}
            {sortedImages.length} image{sortedImages.length === 1 ? "" : "s"} ·{" "}
            {product.active ? "Active" : "Draft"}
            {product.featured ? " · Featured" : ""}
          </small>
        </span>
      </summary>

      <div className="admin-product-body">
        <form
          className="admin-form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(
              {
                action: "update_product",
                id: product.id,
                name,
                slug,
                description,
                categoryId,
                collectionId: collectionId || null,
                supplierId,
                active,
                featured,
              },
              `Saved "${name}".`,
            );
          }}
        >
          <label>
            Name
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            Slug
            <input
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
            />
          </label>
          <label className="admin-col-span-2">
            Description
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label>
            Category
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              {data.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Collection
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
            >
              <option value="">None</option>
              {data.collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Supplier
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
            >
              {data.suppliers.map((sup) => (
                <option key={sup.id} value={sup.id}>
                  {sup.name}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-checkboxes">
            <label className="admin-checkbox">
              <input
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              Active
            </label>
            <label className="admin-checkbox">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
              />
              Featured
            </label>
          </div>
          <div className="actions admin-col-span-2">
            <button className="button primary" disabled={busy}>
              Save Product Details
            </button>
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete "${product.name}"?`)) {
                  void onSave(
                    { action: "delete_product", id: product.id },
                    `Deleted "${product.name}".`,
                  );
                }
              }}
            >
              Delete Product
            </button>
          </div>
        </form>

        <hr className="admin-divider" />

        <div className="admin-section-header">
          <h3>Product Images ({sortedImages.length})</h3>
          <label className="button secondary admin-upload-btn">
            {uploadingImages ? "Uploading…" : "+ Upload More Images"}
            <input
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp"
              disabled={busy || uploadingImages}
              hidden
              onChange={(e) => {
                void handleAddMultipleImages(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
        {imageError && <small className="admin-error">{imageError}</small>}

        <div className="admin-media-strip">
          {sortedImages.map((img, index) => (
            <div key={img.id} className="admin-media-tile">
              {img.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={img.url} alt={img.alt_text} />
              ) : (
                <span>{img.path}</span>
              )}
              <small>
                {index === 0 ? "★ Primary" : `Slide ${index + 1}`} ·{" "}
                {img.alt_text}
              </small>
              <div className="actions">
                {index > 0 && (
                  <button
                    type="button"
                    className="button secondary"
                    disabled={busy}
                    onClick={() =>
                      void onSave(
                        {
                          action: "set_primary_product_image",
                          productId: product.id,
                          imageId: img.id,
                        },
                        "Primary image updated.",
                      )
                    }
                  >
                    Set Primary
                  </button>
                )}
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave(
                      { action: "delete_product_image", id: img.id },
                      "Image removed.",
                    )
                  }
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        <hr className="admin-divider" />

        <h3>Variants &amp; Pricing</h3>
        <ul className="cart-items">
          {product.product_variants.map((variant) => (
            <li key={variant.id}>
              <div>
                <strong>{variant.pack_size}</strong>
                <small>
                  SKU: {variant.sku} · {money(variant.price_paise)} ·{" "}
                  {variant.inventory?.on_hand ?? 0} in stock (
                  {variant.inventory?.reserved ?? 0} reserved)
                </small>
              </div>
              <form
                className="actions"
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  void onSave(
                    {
                      action: "upsert_variant",
                      id: variant.id,
                      productId: product.id,
                      sku: variant.sku,
                      packSize: String(fd.get("packSize")),
                      pricePaise: Math.round(Number(fd.get("price")) * 100),
                      onHand: Math.trunc(Number(fd.get("stock"))),
                      active: fd.get("active") === "on",
                      displayOrder: variant.display_order,
                    },
                    `Updated variant ${variant.sku}.`,
                  );
                }}
              >
                <label>
                  Size
                  <input
                    name="packSize"
                    defaultValue={variant.pack_size}
                    required
                  />
                </label>
                <label>
                  Price (₹)
                  <input
                    name="price"
                    type="number"
                    min={1}
                    step="0.01"
                    defaultValue={(variant.price_paise / 100).toString()}
                    required
                  />
                </label>
                <label>
                  Stock
                  <input
                    name="stock"
                    type="number"
                    min={variant.inventory?.reserved ?? 0}
                    defaultValue={variant.inventory?.on_hand ?? 0}
                    required
                  />
                </label>
                <label className="admin-checkbox">
                  <input
                    name="active"
                    type="checkbox"
                    defaultChecked={variant.active}
                  />
                  Active
                </label>
                <button className="button secondary" disabled={busy}>
                  Save
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() =>
                    void onSave(
                      { action: "delete_variant", id: variant.id },
                      "Variant removed.",
                    )
                  }
                >
                  Delete
                </button>
              </form>
            </li>
          ))}
        </ul>

        <form
          className="actions admin-subform"
          onSubmit={(e) => {
            e.preventDefault();
            void onSave(
              {
                action: "upsert_variant",
                productId: product.id,
                sku: newSku,
                packSize: newSize,
                pricePaise: Math.round(Number(newPrice) * 100),
                onHand: Math.trunc(Number(newStock)),
                active: true,
                displayOrder: product.product_variants.length,
              },
              `Added variant ${newSku}.`,
            );
            setNewSku("");
            setNewSize("");
          }}
        >
          <label>
            New SKU
            <input
              required
              value={newSku}
              onChange={(e) => setNewSku(e.target.value)}
              placeholder="SKU-NEW"
            />
          </label>
          <label>
            Pack Size
            <input
              required
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              placeholder="500 g"
            />
          </label>
          <label>
            Price (₹)
            <input
              required
              type="number"
              min={1}
              step="0.01"
              value={newPrice}
              onChange={(e) => setNewPrice(e.target.value)}
            />
          </label>
          <label>
            Stock
            <input
              required
              type="number"
              min={0}
              value={newStock}
              onChange={(e) => setNewStock(e.target.value)}
            />
          </label>
          <button className="button secondary" disabled={busy}>
            + Add Variant
          </button>
        </form>
      </div>
    </details>
  );
}
