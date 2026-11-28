import type { CSSProperties } from "react";

type Crop = readonly [number, number, number, number];

export function Artwork({
  crop,
  source = "storefront",
  label,
  className = "",
}: {
  crop: Crop;
  source?: "storefront" | "logo" | "story";
  label: string;
  className?: string;
}) {
  const [x, y, width, height] = crop;
  const [originalWidth, originalHeight, file] = {
    storefront: [1199, 1312, "storefront-reference"],
    logo: [1600, 800, "logo"],
    story: [1536, 1024, "story-reference"],
  }[source] as [number, number, string];

  const style: CSSProperties = {
    aspectRatio: width / height,
    backgroundImage: `url("/branding/${file}.jpg")`,
    backgroundSize: `${(originalWidth / width) * 100}% ${(originalHeight / height) * 100}%`,
    backgroundPosition: `${(x / (originalWidth - width || 1)) * 100}% ${(y / (originalHeight - height || 1)) * 100}%`,
  };
  return (
    <div
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      className={`artwork ${className}`}
      style={style}
    />
  );
}
