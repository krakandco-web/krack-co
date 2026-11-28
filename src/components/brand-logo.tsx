import Image from "next/image";

export function BrandLogo({
  decorative = false,
  src = "/branding/official-logo.png",
  alt = "KRAK&CO. — A New Snacking Culture",
}: {
  decorative?: boolean;
  src?: string;
  alt?: string;
}) {
  return (
    <span className="brand-logo">
      <Image
        src={src}
        alt={decorative ? "" : alt}
        width={1600}
        height={800}
        unoptimized
        loading="eager"
      />
    </span>
  );
}

export function PeriPeriArtwork({
  src = "/branding/hero-peri-peri.webp",
  alt = "Peri Peri Murukku pouch, floating murukku and a red chilli",
  logoSrc,
  showLogoOverlay = true,
}: {
  src?: string;
  alt?: string;
  logoSrc?: string;
  showLogoOverlay?: boolean;
}) {
  return (
    <div className="peri-peri-artwork">
      <Image
        src={src}
        alt={alt}
        width={1536}
        height={1024}
        unoptimized
      />
      {showLogoOverlay && (
        <span className="pouch-brand">
          <BrandLogo decorative src={logoSrc} />
        </span>
      )}
    </div>
  );
}
