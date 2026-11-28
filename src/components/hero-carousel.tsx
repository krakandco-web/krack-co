"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { defaultSiteConfig, type HeroSlide } from "../lib/site-config";
import { PeriPeriArtwork } from "./brand-logo";

export function HeroCarousel({
  slides = defaultSiteConfig.heroSlides,
  logoSrc,
}: {
  slides?: readonly HeroSlide[];
  logoSrc?: string;
}) {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const safeActive = slides.length ? active % slides.length : 0;

  useEffect(() => {
    if (hovered || focused || slides.length <= 1) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setTimeout(() => {
      if (!motion.matches)
        setActive((current) => (current + 1) % slides.length);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [active, focused, hovered, slides.length]);

  return (
    <section
      aria-label="Featured snack images"
      className="hero-carousel"
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      <div className="hero-slides">
        {slides.map((slide, index) => (
          <div
            key={`${slide.name}-${index}`}
            className="hero-slide"
            data-active={safeActive === index}
            aria-hidden={safeActive !== index}
          >
            {slide.showLogoOverlay ? (
              <PeriPeriArtwork
                src={slide.src}
                alt={slide.alt}
                logoSrc={logoSrc}
                showLogoOverlay
              />
            ) : (
              <Image
                src={slide.src}
                alt={slide.alt}
                width={1536}
                height={1024}
                unoptimized
                className="hero-slide-snack"
              />
            )}
          </div>
        ))}
      </div>
      <div className="hero-slide-controls">
        {slides.map((slide, index) => (
          <button
            key={`${slide.name}-${index}`}
            type="button"
            aria-label={`Show ${slide.name}`}
            aria-pressed={safeActive === index}
            onClick={() => setActive(index)}
          />
        ))}
      </div>
    </section>
  );
}
