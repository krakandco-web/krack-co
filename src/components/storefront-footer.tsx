"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { defaultSiteConfig, type SiteConfig } from "../lib/site-config";
import { BrandLogo } from "./brand-logo";

const shopLinks = [
  { href: "/shop", label: "All Snacks" },
  { href: "/shop?range=crunchy", label: "Crunchy (Savoury)" },
  { href: "/shop?range=sweet", label: "Brownies" },
] as const;

export function StorefrontFooter({
  liveNewsletter,
  siteConfig = defaultSiteConfig,
}: {
  liveNewsletter: boolean;
  siteConfig?: SiteConfig;
}) {
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <footer>
      <Image
        src={siteConfig.footerLandscapeUrl}
        alt=""
        width={2145}
        height={302}
        unoptimized
        className="storefront-landscape"
      />
      <div className="footer-body">
        <div className="shell footer-grid">
          <div>
            <Link
              href="/"
              className="footer-brand"
              aria-label="KRAK&CO. home, footer"
            >
              <BrandLogo
                decorative
                src={siteConfig.brandLogoUrl}
                alt={siteConfig.brandLogoAlt}
              />
            </Link>
          </div>
          <nav aria-label="Footer home">
            <h2>Home</h2>
            <Link href="/">Back to Home</Link>
          </nav>
          <nav aria-label="Footer shop">
            <h2>Shop</h2>
            {shopLinks.map(({ href, label }) => (
              <Link key={href} href={href}>
                {label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Footer story">
            <h2>Our Story</h2>
            <Link href="/our-story">Our Journey</Link>
            <Link href="/our-story#ingredients">Ingredients &amp; Quality</Link>
          </nav>
          <nav aria-label="Footer help">
            <h2>Help</h2>
            <Link href="/help">FAQs</Link>
            <Link href="/help#shipping">Shipping &amp; Delivery</Link>
            <Link href="/help#returns">Returns &amp; Refunds</Link>
            <Link href="/help#contact">Contact Us</Link>
          </nav>
          <div className="footer-newsletter">
            <h2>Stay in the Crunch Loop</h2>
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                if (!liveNewsletter) {
                  setNotice(
                    "Thanks for your interest. Newsletter signups open when the store launches.",
                  );
                  return;
                }
                const form = event.currentTarget;
                const email = new FormData(form).get("email");
                setBusy(true);
                try {
                  const response = await fetch("/api/newsletter", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, consent: true }),
                  });
                  const result = await response.json();
                  setNotice(
                    response.ok
                      ? "Thanks for joining the Crunch Loop."
                      : (result.error ?? "Could not subscribe."),
                  );
                  if (response.ok) form.reset();
                } catch {
                  setNotice("Could not subscribe. Please try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <label className="sr-only" htmlFor="newsletter-email">
                Newsletter email
              </label>
              <input
                id="newsletter-email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email"
                required
              />
              <button
                className="primary"
                type="submit"
                disabled={busy}
                aria-label={
                  liveNewsletter
                    ? "Subscribe to the newsletter"
                    : "Check newsletter availability"
                }
              >
                →
              </button>
            </form>
            <p className="newsletter-status" role="status">
              {notice ||
                (liveNewsletter
                  ? "Subscribe to receive KRAK&CO. news by email."
                  : "Newsletter preview")}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
