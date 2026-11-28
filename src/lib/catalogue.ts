export const collections = [
  "South Indian",
  "North Indian",
  "Brownies & Sweets",
] as const;

export const products = [
  {
    slug: "original-murukku",
    name: "Original Murukku",
    collection: collections[0],
    price: 24900,
    size: "200 g",
    description: "Golden, crisp spirals inspired by a South Indian favourite.",
    x: 80,
  },
  {
    slug: "peri-peri-murukku",
    name: "Peri Peri Murukku",
    collection: collections[0],
    price: 24900,
    size: "200 g",
    description: "A fiery peri peri twist on a crisp South Indian classic.",
    x: 357,
  },
  {
    slug: "nimki",
    name: "Nimki",
    collection: collections[1],
    price: 19900,
    size: "200 g",
    description: "Crisp, savoury triangles inspired by North Indian teatime.",
    x: 621,
  },
  {
    slug: "chocolate-brownie",
    name: "Chocolate Brownie",
    collection: collections[2],
    price: 29900,
    size: "4 pcs",
    description: "Rich chocolate brownies with a fudgy centre.",
    x: 888,
  },
] as const;

export type ProductImage = {
  url: string;
  alt: string;
};

export type Product = {
  slug: string;
  name: string;
  collection: string;
  price: number;
  size: string;
  description: string;
  x?: number;
  image?: string;
  imageAlt?: string;
  images?: ProductImage[];
  featured?: boolean;
  variantId?: string;
  variants?: { id: string; size: string; price: number }[];
};
export const money = (paise: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
