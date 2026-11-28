"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import { Artwork } from "./artwork";
import { BrandLogo, PeriPeriArtwork } from "./brand-logo";
import { HeroCarousel } from "./hero-carousel";
import { StorefrontFooter } from "./storefront-footer";
import { AccountPage } from "./account-page";
import { CheckoutForm } from "./checkout-form";
import { StorefrontSearch } from "./storefront-search";
import { collections, money, type Product } from "../lib/catalogue";

type Page =
  | "home"
  | "shop"
  | "our-story"
  | "help"
  | "cart"
  | "checkout"
  | "product"
  | "account";
type Cart = Record<string, number>;
const emptyCart = "{}";
const cartKey = "krak-preview-cart";
const cartEvent = "krak-cart";

function subscribe(callback: () => void) {
  window.addEventListener(cartEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(cartEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

function cartSnapshot() {
  return localStorage.getItem(cartKey) ?? emptyCart;
}

function readCart(snapshot: string): Cart {
  try {
    const data = JSON.parse(snapshot);
    return Object.fromEntries(
      Object.keys(data ?? {})
        .filter((key) => /^[a-z0-9-]+$/.test(key))
        .flatMap((slug) => {
          const count = data?.[slug];
          return Number.isInteger(count) && count > 0 && count <= 99
            ? [[slug, count]]
            : [];
        }),
    );
  } catch {
    return {};
  }
}

function updateCart(
  slug: string,
  change: number,
  previous: number,
  legacy?: string,
) {
  const cart = readCart(cartSnapshot());
  const next = Math.max(
    0,
    Math.min(
      99,
      (cart[slug] ?? (legacy ? cart[legacy] : undefined) ?? previous) + change,
    ),
  );
  if (legacy) delete cart[legacy];
  if (next) cart[slug] = next;
  else delete cart[slug];
  localStorage.setItem(cartKey, JSON.stringify(cart));
  window.dispatchEvent(new Event(cartEvent));
  return next;
}

function ProductArt({ product }: { product: Product }) {
  if (product.image)
    return (
      <Image
        src={product.image}
        alt={product.imageAlt ?? product.name}
        width={600}
        height={260}
        unoptimized
        className="product-art original-murukku-art"
      />
    );
  if (product.slug === "original-murukku") {
    return (
      <Image
        src="/branding/original-murukku.webp"
        alt={product.name}
        width={1200}
        height={614}
        unoptimized
        className="product-art original-murukku-art"
      />
    );
  }
  if (product.x === undefined) {
    return <div className="product-art product-no-image" />;
  }
  return (
    <Artwork
      crop={[product.x, 579, 222, 96]}
      label={product.name}
      className="product-art"
    />
  );
}

function SnackGrid({
  items,
  add,
}: {
  items: readonly Product[];
  add?: (slug: string) => void;
}) {
  if (!items.length)
    return <p className="empty">No snacks match your search.</p>;
  return (
    <div className="snack-grid">
      {items.map((product) => (
        <article className="snack-card" key={product.slug}>
          <Link href={`/products/${product.slug}`}>
            <div className="product-card-media">
              <ProductArt product={product} />
              {product.slug === "original-murukku" && (
                <span className="bestseller-badge">
                  <span aria-hidden="true">★</span> Bestseller
                </span>
              )}
            </div>
            <h3>{product.name}</h3>
          </Link>
          <div className="card-meta">
            <span>
              {money(product.price)} <small>· {product.size}</small>
            </span>
            {add && (
              <button
                type="button"
                className="add"
                aria-label={`Add ${product.name} to cart`}
                onClick={() => add(product.variantId ?? product.slug)}
              >
                +
              </button>
            )}
          </div>
        </article>
      ))}
    </div>
  );
}

function Browse({
  products,
  shop = false,
  add,
  initialCollection = "All Products",
  initialQuery = "",
}: {
  products: readonly Product[];
  shop?: boolean;
  add: (slug: string) => void;
  initialCollection?: string;
  initialQuery?: string;
}) {
  const [collection, setCollection] = useState(initialCollection);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState("featured");
  const items = products.filter(
    (product) =>
      (collection === "All Products" ||
        product.collection === collection ||
        (collection === "Crunchy" && product.collection !== collections[2])) &&
      product.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  if (sort === "low") items.sort((a, b) => a.price - b.price);
  if (sort === "high") items.sort((a, b) => b.price - a.price);
  return (
    <section className="section shell" id="range">
      {shop ? <h1>Our Snack Range</h1> : <h2>Explore Our Snack Range</h2>}
      <div
        className="filters shop-collections"
        role="group"
        aria-label="Filter by collection"
      >
        {[
          "All Products",
          ...new Set([
            ...collections,
            ...products.map((item) => item.collection),
          ]),
        ].map((item) => (
          <button
            type="button"
            key={item}
            aria-pressed={collection === item}
            onClick={() => setCollection(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {shop && (
        <div className="shop-controls" id="search">
          <label>
            Search snacks
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try murukku"
            />
          </label>
          <label>
            Sort by
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="featured">Featured</option>
              <option value="low">Price, low to high</option>
              <option value="high">Price, high to low</option>
            </select>
          </label>
        </div>
      )}
      <SnackGrid items={items} add={shop ? add : undefined} />
    </section>
  );
}

export function Storefront({
  catalogue,
  liveAccount = false,
  liveNewsletter = false,
  liveCheckout = false,
  onlinePayments = false,
  page,
  product,
  initialCollection,
  initialQuery,
}: {
  page: Page;
  catalogue: readonly Product[];
  liveAccount?: boolean;
  liveNewsletter?: boolean;
  liveCheckout?: boolean;
  onlinePayments?: boolean;
  product?: Product;
  initialCollection?: string;
  initialQuery?: string;
}) {
  const snapshot = useSyncExternalStore(
    subscribe,
    cartSnapshot,
    () => emptyCart,
  );
  const cart = readCart(snapshot);
  const cartItems = catalogue.flatMap((item) =>
    item.variants?.length
      ? item.variants.map((variant) => ({
          ...item,
          ...variant,
          variantId: variant.id,
          key: variant.id,
          quantity:
            cart[variant.id] ??
            (variant.id === item.variantId ? (cart[item.slug] ?? 0) : 0),
        }))
      : [{ ...item, key: item.slug, quantity: cart[item.slug] ?? 0 }],
  );
  const count = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const total = cartItems.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0,
  );
  const [status, setStatus] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [variantChoice, setVariantChoice] = useState("");
  const selectedVariant =
    product?.variants?.find((variant) => variant.id === variantChoice) ??
    product?.variants?.[0];

  function add(key: string, amount = 1) {
    const item = cartItems.find((entry) => entry.key === key);
    if (!item) return;
    const legacy =
      item.variantId !== undefined &&
      item.variantId ===
        catalogue.find((entry) => entry.slug === item.slug)?.variantId
        ? item.slug
        : undefined;
    const next = updateCart(key, amount, item.quantity, legacy);
    setStatus(`${item.name}: ${next} in your cart`);
  }
  return (
    <>
      <header
        className={page === "home" ? "site-header home-header" : "site-header"}
      >
        <div className="shell nav">
          <Link href="/" aria-label="KRAK&CO. home" className="header-brand">
            <BrandLogo decorative />
          </Link>
          <nav aria-label="Main navigation">
            <Link href="/" aria-current={page === "home" ? "page" : undefined}>
              Home
            </Link>
            <Link
              href="/shop"
              aria-current={page === "shop" ? "page" : undefined}
            >
              Shop
            </Link>
            <Link
              href="/our-story"
              aria-current={page === "our-story" ? "page" : undefined}
            >
              Our Story
            </Link>
            <Link href="/#range">Explore Range</Link>
            <Link
              href="/help"
              aria-current={page === "help" ? "page" : undefined}
            >
              Help
            </Link>
          </nav>
          <div className="nav-actions">
            <StorefrontSearch products={catalogue} />
            <Link href="/account" aria-label="Account" className="nav-icon">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <circle cx="12" cy="7" r="3.2" />
                <path d="M3.8 20v-1.4a5.2 5.2 0 0 1 5.2-5.2h6a5.2 5.2 0 0 1 5.2 5.2V20Z" />
              </svg>
            </Link>
            <Link
              href="/cart"
              className="cart-link nav-icon"
              aria-label={`Cart ${count}`}
            >
              <svg
                viewBox="0 0 26 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path d="M1 2h4l4 14h12l3-10H6" />
                <circle cx="11" cy="21" r="1.5" />
                <circle cx="20" cy="21" r="1.5" />
              </svg>
              <span>{count}</span>
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className={page === "home" ? "home-main" : undefined}>
        <div className="sr-only" role="status">
          {status}
        </div>
        {page === "home" && (
          <>
            <section className="hero">
              <div className="shell hero-grid">
                <div className="hero-copy">
                  <span className="hero-label">
                    <b aria-hidden="true">+</b> The New Indian
                  </span>
                  <h1 className="hero-heading">
                    Snacking
                    <br />
                    <em>Culture.</em>
                    <svg
                      className="hero-sparks"
                      viewBox="0 0 52 49"
                      aria-hidden="true"
                    >
                      <path d="M4 34C5 24 8 9 13 4c3-4 8-2 7 2C18 13 10 26 4 34Z" />
                      <path d="M15 39c4-8 16-20 22-22 5-2 8 1 5 5-4 5-17 13-27 17Z" />
                      <path d="M24 47c7-4 17-8 23-8 4 0 5 3 2 5-4 3-17 4-25 3Z" />
                    </svg>
                  </h1>
                  <svg
                    className="hero-underline"
                    viewBox="0 0 340 28"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 27C75 10 167 2 236 2c13 0 15 4 6 9l-10 6c42-12 79-10 107 9-37-13-80-13-119-2-10 3-12-2-5-8l10-7C157 9 73 16 1 27Z"
                      fill="currentColor"
                    />
                  </svg>
                  <p>
                    Bold Indian flavours, classic favourites and indulgent bakes
                    — crafted for today’s snack lovers.
                  </p>
                  <div className="actions">
                    <Link className="button primary" href="/shop">
                      Shop Now <span aria-hidden="true">→</span>
                    </Link>
                    <Link className="button secondary" href="/our-story">
                      Our Story
                    </Link>
                  </div>
                </div>
                <HeroCarousel />
              </div>
            </section>
            <div className="benefits">
              <div className="shell benefit-grid">
                <span>
                  <Artwork crop={[142, 462, 37, 38]} label="" />
                  Authentic Indian Flavours
                </span>
                <span>
                  <Artwork crop={[398, 461, 43, 39]} label="" />
                  Regional Favourites
                </span>
                <span>
                  <Artwork crop={[652, 462, 45, 38]} label="" />
                  Sweet &amp; Savoury
                </span>
                <span>
                  <Artwork crop={[902, 461, 43, 39]} label="" />
                  Thoughtful Packaging
                </span>
              </div>
            </div>
            <div className="home-merchandise">
              <section className="section shell signature">
                <div className="section-heading">
                  <h2>Our Signature Range</h2>
                  <Link href="/shop" className="view-range">
                    View All <span aria-hidden="true">→</span>
                  </Link>
                </div>
                <SnackGrid
                  items={catalogue.filter((item) => item.featured !== false)}
                  add={add}
                />
              </section>
              <section className="shell range-editorial" id="range">
                <div className="section-heading">
                  <h2>Explore Our Range</h2>
                  <p>
                    Two worlds of snacking, crafted with the same love for
                    flavour.
                  </p>
                </div>
                <div className="range-tiles">
                  <Link
                    href="/shop?range=crunchy"
                    aria-label="Shop crunchy snacks"
                  >
                    <Image
                      src="/branding/hero-crunchy.webp"
                      alt=""
                      width={1536}
                      height={1024}
                      unoptimized
                      className="range-art"
                    />
                    <div className="range-copy">
                      <h3>Crunchy</h3>
                      <p>Murukku, Nimki and other savoury favourites.</p>
                      <span className="range-arrow" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </Link>
                  <Link
                    href="/shop?range=sweet"
                    aria-label="Shop brownies and sweets"
                  >
                    <Image
                      src="/branding/hero-brownies.webp"
                      alt=""
                      width={1536}
                      height={1024}
                      unoptimized
                      className="range-art"
                    />
                    <div className="range-copy">
                      <h3>Brownies</h3>
                      <p>Rich, fudgy and irresistible.</p>
                      <span className="range-arrow" aria-hidden="true">
                        →
                      </span>
                    </div>
                  </Link>
                </div>
              </section>
            </div>
            <section className="home-story">
              <Link
                href="/our-story"
                aria-label="Our Story — India’s snacks, in a new avatar"
              >
                <BrandLogo decorative />
                <h2>India’s snacks, in a new avatar.</h2>
                <span className="story-spark" aria-hidden="true">
                  ✦
                </span>
              </Link>
            </section>
          </>
        )}
        {page === "shop" && (
          <Browse
            shop
            products={catalogue}
            add={add}
            initialCollection={initialCollection}
            initialQuery={initialQuery}
          />
        )}
        {page === "product" && product && (
          <section className="section shell product-detail">
            <div>
              {!product.image && product.slug === "peri-peri-murukku" ? (
                <PeriPeriArtwork />
              ) : (
                <ProductArt product={product} />
              )}
            </div>
            <div>
              <Link href="/shop">All Snacks</Link>
              <h1>{product.name}</h1>
              <p>{product.description}</p>
              <p className="product-price">
                {money(selectedVariant?.price ?? product.price)}{" "}
                <small>· {selectedVariant?.size ?? product.size}</small>
              </p>
              {product.variants && product.variants.length > 1 && (
                <label className="quantity-label">
                  Pack size
                  <select
                    value={selectedVariant?.id}
                    onChange={(event) => setVariantChoice(event.target.value)}
                  >
                    {product.variants.map((variant) => (
                      <option key={variant.id} value={variant.id}>
                        {variant.size}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="quantity-label">
                Quantity{" "}
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={quantity || ""}
                  onChange={(event) =>
                    setQuantity(
                      Math.max(
                        0,
                        Math.min(99, Math.trunc(Number(event.target.value))),
                      ),
                    )
                  }
                />
              </label>
              <button
                className="button primary"
                disabled={!quantity}
                onClick={() =>
                  add(selectedVariant?.id ?? product.slug, quantity)
                }
              >
                Add to Cart
              </button>
              {status && (
                <p>
                  {status} · <Link href="/cart">View cart</Link>
                </p>
              )}
            </div>
          </section>
        )}
        {page === "our-story" && (
          <>
            <section className="section shell story">
              <div>
                <h1>
                  The Story of <em>KRAK&amp;CO.</em>
                </h1>
                <p>
                  KRAK&amp;CO. brings together the regional snacks we grew up
                  with and the flavours we want to share today. Think crisp
                  murukku, savoury nimki and a brownie when the occasion calls
                  for chocolate.
                </p>
                <Link className="button primary" href="/shop">
                  Explore the Range
                </Link>
              </div>
              <div className="story-shopfront">
                <Image
                  src="/branding/story-shopfront.webp"
                  alt="Illustrated KRAK&CO. snack shop with a striped awning, palms and a kite"
                  width={1536}
                  height={1024}
                  unoptimized
                  loading="eager"
                />
                <span className="shopfront-brand">
                  <BrandLogo decorative />
                </span>
              </div>
            </section>
            <section className="section shell narrow" id="ingredients">
              <h2>Ingredients &amp; Quality</h2>
              <p>
                Ingredient and allergen information will appear on individual
                product pages when the store launches.
              </p>
              <Link className="button secondary" href="/shop">
                Browse the Range
              </Link>
            </section>
          </>
        )}
        {page === "account" && <AccountPage live={liveAccount} />}
        {page === "help" && (
          <section className="section shell narrow">
            <h1>How Can We Help?</h1>
            <details>
              <summary>Can I place an order?</summary>
              <p>
                The storefront is in preview. You can browse, build a cart and
                review checkout.
              </p>
            </details>
            <details>
              <summary>What snacks are in the range?</summary>
              <p>
                Browse South Indian, North Indian, and Brownies &amp; Sweets in
                the <Link href="/shop">shop</Link>.
              </p>
            </details>
            <details id="shipping">
              <summary>Can snacks arrive in separate shipments?</summary>
              <p>
                Products from different suppliers may be shipped separately.
              </p>
            </details>
            <section className="help-topic" id="returns">
              <h2>Returns &amp; Refunds</h2>
              <p>
                The store’s returns policy will be published before orders open.
              </p>
            </section>
            <section className="help-topic" id="contact">
              <h2>Contact Us</h2>
              <p>
                Customer support details will be available when the store
                launches.
              </p>
            </section>
          </section>
        )}
        {(page === "cart" || page === "checkout") && (
          <section className="section shell narrow">
            <h1>
              {page === "cart"
                ? "Your Cart"
                : liveCheckout
                  ? "Checkout"
                  : "Checkout Preview"}
            </h1>
            {!count ? (
              <div className="empty">
                <p>Your cart is empty.</p>
                <Link className="button primary" href="/shop">
                  Shop Snacks
                </Link>
              </div>
            ) : (
              <>
                <ul className="cart-items">
                  {cartItems
                    .filter((item) => item.quantity)
                    .map((item) => (
                      <li key={item.key}>
                        <div>
                          <Link href={`/products/${item.slug}`}>
                            <strong>{item.name}</strong>
                          </Link>
                          <small>{item.size}</small>
                        </div>
                        {page === "cart" ? (
                          <div className="stepper">
                            <button
                              type="button"
                              onClick={() => add(item.key, -1)}
                              aria-label={`Decrease ${item.name} quantity`}
                            >
                              −
                            </button>
                            <span>{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => add(item.key)}
                              aria-label={`Increase ${item.name} quantity`}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <span>× {item.quantity}</span>
                        )}
                        <strong>{money(item.price * item.quantity)}</strong>
                      </li>
                    ))}
                </ul>
                <p className="subtotal">
                  <strong>Subtotal</strong>
                  <strong>{money(total)}</strong>
                </p>
                {page === "cart" ? (
                  <Link className="button primary" href="/checkout">
                    Review Checkout
                  </Link>
                ) : (
                  !liveCheckout && (
                    <>
                      <p>
                        Checkout will open when delivery and payments are
                        connected.
                      </p>
                      <Link className="button secondary" href="/cart">
                        Back to Cart
                      </Link>
                    </>
                  )
                )}
              </>
            )}
            {page === "checkout" && liveCheckout && (
              <CheckoutForm
                onlinePayments={onlinePayments}
                lines={cartItems.flatMap((item) =>
                  item.variantId && item.quantity
                    ? [{ variant_id: item.variantId, quantity: item.quantity }]
                    : [],
                )}
                onOrderConfirmed={(lines) => {
                  const current = readCart(cartSnapshot());
                  for (const line of lines) {
                    const item = cartItems.find(
                      (entry) => entry.key === line.variant_id,
                    );
                    if (!item) continue;
                    const quantity =
                      current[item.key] ??
                      (item.variantId ===
                      catalogue.find((entry) => entry.slug === item.slug)
                        ?.variantId
                        ? current[item.slug]
                        : undefined) ??
                      0;
                    delete current[item.slug];
                    const remaining = quantity - line.quantity;
                    if (remaining > 0) current[item.key] = remaining;
                    else delete current[item.key];
                  }
                  localStorage.setItem(cartKey, JSON.stringify(current));
                  window.dispatchEvent(new Event(cartEvent));
                }}
              />
            )}
          </section>
        )}
      </main>
      <StorefrontFooter liveNewsletter={liveNewsletter} />
    </>
  );
}
