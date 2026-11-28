import Image from "next/image";

export function BrandLogo({ decorative = false }: { decorative?: boolean }) {
  return (
    <span className="brand-logo">
      <Image
        src="/branding/official-logo.png"
        alt={decorative ? "" : "KRAK&CO. — A New Snacking Culture"}
        width={1600}
        height={800}
        unoptimized
        loading="eager"
      />
    </span>
  );
}

export function PeriPeriArtwork() {
  return (
    <div className="peri-peri-artwork">
      <Image
        src="/branding/hero-peri-peri.webp"
        alt="Peri Peri Murukku pouch, floating murukku and a red chilli"
        width={1536}
        height={1024}
        unoptimized
      />
      <span className="pouch-brand">
        <BrandLogo decorative />
      </span>
    </div>
  );
}
