"use client";

import { useState } from "react";
import { defaultSiteConfig, type SiteConfig } from "../../lib/site-config";
import { ImageField } from "./image-field";

export function SiteImagesTab({
  initialConfig,
  busy,
  onSave,
}: {
  initialConfig: SiteConfig;
  busy: boolean;
  onSave: (body: unknown, successMessage?: string) => Promise<void>;
}) {
  const [config, setConfig] = useState<SiteConfig>(initialConfig);

  function updateField<K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  function updateSlide(
    index: number,
    patch: Partial<SiteConfig["heroSlides"][number]>,
  ) {
    setConfig((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.map((slide, idx) =>
        idx === index ? { ...slide, ...patch } : slide,
      ),
    }));
  }

  return (
    <form
      className="admin-stack"
      onSubmit={(e) => {
        e.preventDefault();
        void onSave(
          { action: "update_site_config", config },
          "Website images and copy updated.",
        );
      }}
    >
      <section className="account-card admin-stack">
        <div className="admin-section-header">
          <div>
            <h2>Brand &amp; Global Images</h2>
            <p className="admin-muted">
              Upload new images or choose presets to replace any visual across the
              header, hero, tiles, story page, and footer.
            </p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="button secondary"
              disabled={busy}
              onClick={() => setConfig(defaultSiteConfig)}
            >
              Reset Defaults
            </button>
            <button className="button primary" disabled={busy}>
              Save All Website Changes
            </button>
          </div>
        </div>

        <ImageField
          label="Header & Footer Brand Logo"
          value={config.brandLogoUrl}
          onChange={(url) => updateField("brandLogoUrl", url)}
        />
        <label>
          Brand Logo Alt Text
          <input
            required
            value={config.brandLogoAlt}
            onChange={(e) => updateField("brandLogoAlt", e.target.value)}
          />
        </label>
        <ImageField
          label="Footer Landscape Artwork"
          value={config.footerLandscapeUrl}
          onChange={(url) => updateField("footerLandscapeUrl", url)}
        />
      </section>

      <section className="account-card admin-stack">
        <h2>Home Hero Copy &amp; Carousel Slides</h2>
        <div className="admin-form-grid">
          <label>
            Hero Eyebrow Label
            <input
              required
              value={config.heroLabel}
              onChange={(e) => updateField("heroLabel", e.target.value)}
            />
          </label>
          <label>
            Heading Line 1
            <input
              required
              value={config.heroHeadingLine1}
              onChange={(e) => updateField("heroHeadingLine1", e.target.value)}
            />
          </label>
          <label>
            Heading Line 2 (Italic)
            <input
              required
              value={config.heroHeadingLine2}
              onChange={(e) => updateField("heroHeadingLine2", e.target.value)}
            />
          </label>
          <label className="admin-col-span-2">
            Hero Description
            <textarea
              required
              rows={2}
              value={config.heroDescription}
              onChange={(e) => updateField("heroDescription", e.target.value)}
            />
          </label>
        </div>

        <div className="admin-section-header">
          <h3>Hero Carousel Slides ({config.heroSlides.length})</h3>
          {config.heroSlides.length < 8 && (
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                updateField("heroSlides", [
                  ...config.heroSlides,
                  {
                    name: `Slide ${config.heroSlides.length + 1}`,
                    src: "/branding/hero-crunchy.webp",
                    alt: "Featured snack slide",
                    showLogoOverlay: false,
                  },
                ])
              }
            >
              + Add Slide
            </button>
          )}
        </div>

        <div className="admin-stack">
          {config.heroSlides.map((slide, index) => (
            <div key={index} className="admin-slide-card">
              <div className="admin-section-header">
                <strong>Slide {index + 1}</strong>
                {config.heroSlides.length > 1 && (
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() =>
                      updateField(
                        "heroSlides",
                        config.heroSlides.filter((_, idx) => idx !== index),
                      )
                    }
                  >
                    Remove Slide
                  </button>
                )}
              </div>
              <ImageField
                label="Slide Image"
                value={slide.src}
                onChange={(url) => updateSlide(index, { src: url })}
              />
              <div className="admin-form-grid">
                <label>
                  Slide Title
                  <input
                    required
                    value={slide.name}
                    onChange={(e) => updateSlide(index, { name: e.target.value })}
                  />
                </label>
                <label>
                  Alt Text
                  <input
                    value={slide.alt}
                    onChange={(e) => updateSlide(index, { alt: e.target.value })}
                  />
                </label>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(slide.showLogoOverlay)}
                    onChange={(e) =>
                      updateSlide(index, { showLogoOverlay: e.target.checked })
                    }
                  />
                  Show Brand Logo Overlay on Slide
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="account-card admin-stack">
        <h2>Explore Our Range Tiles</h2>
        <div className="admin-form-grid">
          <div className="admin-col-span-2">
            <ImageField
              label="Crunchy Tile Image"
              value={config.crunchyTileImage}
              onChange={(url) => updateField("crunchyTileImage", url)}
            />
          </div>
          <label>
            Crunchy Tile Title
            <input
              required
              value={config.crunchyTileTitle}
              onChange={(e) => updateField("crunchyTileTitle", e.target.value)}
            />
          </label>
          <label>
            Crunchy Tile Description
            <input
              required
              value={config.crunchyTileDescription}
              onChange={(e) =>
                updateField("crunchyTileDescription", e.target.value)
              }
            />
          </label>
          <div className="admin-col-span-2">
            <ImageField
              label="Brownies & Sweets Tile Image"
              value={config.sweetTileImage}
              onChange={(url) => updateField("sweetTileImage", url)}
            />
          </div>
          <label>
            Brownies Tile Title
            <input
              required
              value={config.sweetTileTitle}
              onChange={(e) => updateField("sweetTileTitle", e.target.value)}
            />
          </label>
          <label>
            Brownies Tile Description
            <input
              required
              value={config.sweetTileDescription}
              onChange={(e) =>
                updateField("sweetTileDescription", e.target.value)
              }
            />
          </label>
        </div>
      </section>

      <section className="account-card admin-stack">
        <h2>Story Banner &amp; Our Story Page</h2>
        <label>
          Home Story Banner Heading
          <input
            required
            value={config.homeStoryHeading}
            onChange={(e) => updateField("homeStoryHeading", e.target.value)}
          />
        </label>
        <ImageField
          label="Our Story Shopfront Illustration"
          value={config.storyShopfrontImage}
          onChange={(url) => updateField("storyShopfrontImage", url)}
        />
        <label>
          Shopfront Image Alt Text
          <input
            value={config.storyShopfrontAlt}
            onChange={(e) => updateField("storyShopfrontAlt", e.target.value)}
          />
        </label>
        <label>
          Our Story Body Copy
          <textarea
            required
            rows={3}
            value={config.storyBody}
            onChange={(e) => updateField("storyBody", e.target.value)}
          />
        </label>
        <label>
          Ingredients &amp; Quality Copy
          <textarea
            required
            rows={2}
            value={config.ingredientsBody}
            onChange={(e) => updateField("ingredientsBody", e.target.value)}
          />
        </label>
        <div className="actions">
          <button className="button primary" disabled={busy}>
            Save All Website Changes
          </button>
        </div>
      </section>
    </form>
  );
}
