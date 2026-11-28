"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Product } from "../lib/catalogue";

export function StorefrontSearch({
  products,
}: {
  products: readonly Product[];
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const [query, setQuery] = useState("");
  const term = query.trim();
  const matches = term
    ? products.filter((item) =>
        item.name.toLowerCase().includes(term.toLowerCase()),
      )
    : [];

  return (
    <>
      <button
        type="button"
        aria-label="Search snacks"
        aria-haspopup="dialog"
        className="nav-icon"
        onClick={() => dialog.current?.showModal()}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m16 16 5 5" />
        </svg>
      </button>
      <dialog
        ref={dialog}
        className="storefront-search"
        aria-labelledby="storefront-search-title"
      >
        <div className="search-dialog-heading">
          <h2 id="storefront-search-title">Search snacks</h2>
          <button
            type="button"
            className="nav-icon"
            aria-label="Close search"
            onClick={() => dialog.current?.close()}
          >
            ×
          </button>
        </div>
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            if (!term) return;
            dialog.current?.close();
            router.push(`/shop?${new URLSearchParams({ q: term })}`);
          }}
        >
          <label className="sr-only" htmlFor="storefront-search-field">
            Search products
          </label>
          <input
            id="storefront-search-field"
            type="search"
            placeholder="Try murukku or brownie"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={120}
            autoFocus
          />
          <button className="button primary" type="submit" disabled={!term}>
            Search
          </button>
        </form>
        {term &&
          (matches.length ? (
            <ul className="search-suggestions" aria-label="Matching products">
              {matches.map((product) => (
                <li key={product.slug}>
                  <Link
                    href={`/products/${product.slug}`}
                    onClick={() => dialog.current?.close()}
                  >
                    {product.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="search-empty" role="status">
              No snacks match your search.
            </p>
          ))}
      </dialog>
    </>
  );
}
