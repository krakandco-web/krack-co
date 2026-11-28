import { z } from "zod";

export const heroSlideSchema = z.object({
  name: z.string().trim().min(1).max(80),
  src: z.string().trim().min(1).max(500),
  alt: z.string().trim().max(200),
  showLogoOverlay: z.boolean().optional(),
});

export const siteConfigSchema = z.object({
  brandLogoUrl: z.string().trim().min(1).max(500),
  brandLogoAlt: z.string().trim().max(200),
  footerLandscapeUrl: z.string().trim().min(1).max(500),
  heroLabel: z.string().trim().min(1).max(80),
  heroHeadingLine1: z.string().trim().min(1).max(60),
  heroHeadingLine2: z.string().trim().min(1).max(60),
  heroDescription: z.string().trim().min(1).max(300),
  heroSlides: z.array(heroSlideSchema).min(1).max(8),
  crunchyTileImage: z.string().trim().min(1).max(500),
  crunchyTileTitle: z.string().trim().min(1).max(80),
  crunchyTileDescription: z.string().trim().min(1).max(200),
  sweetTileImage: z.string().trim().min(1).max(500),
  sweetTileTitle: z.string().trim().min(1).max(80),
  sweetTileDescription: z.string().trim().min(1).max(200),
  homeStoryHeading: z.string().trim().min(1).max(160),
  storyShopfrontImage: z.string().trim().min(1).max(500),
  storyShopfrontAlt: z.string().trim().max(200),
  storyBody: z.string().trim().min(1).max(1000),
  ingredientsBody: z.string().trim().min(1).max(1000),
});

export type HeroSlide = z.infer<typeof heroSlideSchema>;
export type SiteConfig = z.infer<typeof siteConfigSchema>;

export const defaultSiteConfig: SiteConfig = {
  brandLogoUrl: "/branding/official-logo.png",
  brandLogoAlt: "KRAK&CO. — A New Snacking Culture",
  footerLandscapeUrl: "/branding/storefront-landscape.webp",
  heroLabel: "The New Indian",
  heroHeadingLine1: "Snacking",
  heroHeadingLine2: "Culture.",
  heroDescription:
    "Bold Indian flavours, classic favourites and indulgent bakes — crafted for today’s snack lovers.",
  heroSlides: [
    {
      name: "Peri Peri Murukku",
      src: "/branding/hero-peri-peri.webp",
      alt: "Peri Peri Murukku pouch, floating murukku and a red chilli",
      showLogoOverlay: true,
    },
    {
      name: "Crunchy snacks",
      src: "/branding/hero-crunchy.webp",
      alt: "Golden murukku rings and triangular nimki",
      showLogoOverlay: false,
    },
    {
      name: "Chocolate brownies",
      src: "/branding/hero-brownies.webp",
      alt: "A stack of chocolate brownies with a floating brownie bite",
      showLogoOverlay: false,
    },
  ],
  crunchyTileImage: "/branding/hero-crunchy.webp",
  crunchyTileTitle: "Crunchy",
  crunchyTileDescription: "Murukku, Nimki and other savoury favourites.",
  sweetTileImage: "/branding/hero-brownies.webp",
  sweetTileTitle: "Brownies",
  sweetTileDescription: "Rich, fudgy and irresistible.",
  homeStoryHeading: "India’s snacks, in a new avatar.",
  storyShopfrontImage: "/branding/story-shopfront.webp",
  storyShopfrontAlt:
    "Illustrated KRAK&CO. snack shop with a striped awning, palms and a kite",
  storyBody:
    "KRAK&CO. brings together the regional snacks we grew up with and the flavours we want to share today. Think crisp murukku, savoury nimki and a brownie when the occasion calls for chocolate.",
  ingredientsBody:
    "Ingredient and allergen information will appear on individual product pages when the store launches.",
};

export function mergeSiteConfig(raw: unknown): SiteConfig {
  if (!raw || typeof raw !== "object") return defaultSiteConfig;
  const candidate = { ...defaultSiteConfig, ...(raw as Record<string, unknown>) };
  const parsed = siteConfigSchema.safeParse(candidate);
  return parsed.success ? parsed.data : defaultSiteConfig;
}

export const brandingPresets = [
  { label: "Official Logo", url: "/branding/official-logo.png" },
  { label: "Header Wordmark", url: "/branding/header-wordmark.webp" },
  { label: "Hero: Peri Peri Murukku", url: "/branding/hero-peri-peri.webp" },
  { label: "Hero: Crunchy Snacks", url: "/branding/hero-crunchy.webp" },
  { label: "Hero: Chocolate Brownies", url: "/branding/hero-brownies.webp" },
  { label: "Product: Original Murukku", url: "/branding/original-murukku.webp" },
  { label: "Story Shopfront", url: "/branding/story-shopfront.webp" },
  { label: "Footer Landscape", url: "/branding/storefront-landscape.webp" },
] as const;
