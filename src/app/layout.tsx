import type { Metadata } from "next";
import { PageTransition } from "../components/page-transition";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "KRAK&CO. | A New Snacking Culture",
    template: "%s | KRAK&CO.",
  },
  description:
    "Regional Indian favourites, bold flavours and indulgent bakes from KRAK&CO.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en-IN">
      <body>
        {children}
        <svg width="0" height="0" className="brand-filter" aria-hidden="true">
          <filter id="brand-paper-key" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 -5 0 4.04"
            />
          </filter>
        </svg>
        <Suspense fallback={null}>
          <PageTransition />
        </Suspense>
      </body>
    </html>
  );
}
