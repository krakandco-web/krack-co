"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { PeriPeriArtwork } from "./brand-logo";

const slides = [
  {
    name: "Peri Peri Murukku",
  },
  {
    name: "Crunchy snacks",
    src: "/branding/hero-crunchy.webp",
    alt: "Golden murukku rings and triangular nimki",
  },
  {
    name: "Chocolate brownies",
    src: "/branding/hero-brownies.webp",
    alt: "A stack of chocolate brownies with a floating brownie bite",
  },
] as const;

export function HeroCarousel() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (hovered || focused) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const timer = window.setTimeout(() => {
      if (!motion.matches)
        setActive((current) => (current + 1) % slides.length);
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [active, focused, hovered]);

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
            key={slide.name}
            className="hero-slide"
            data-active={active === index}
            aria-hidden={active !== index}
          >
            {"src" in slide ? (
              <Image
                src={slide.src}
                alt={slide.alt}
                width={1536}
                height={1024}
                unoptimized
                className="hero-slide-snack"
              />
            ) : (
              <PeriPeriArtwork />
            )}
          </div>
        ))}
      </div>
      <div className="hero-slide-controls">
        {slides.map((slide, index) => (
          <button
            key={slide.name}
            type="button"
            aria-label={`Show ${slide.name}`}
            aria-pressed={active === index}
            onClick={() => setActive(index)}
          />
        ))}
      </div>
    </section>
  );
}
