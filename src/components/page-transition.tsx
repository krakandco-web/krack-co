"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

export function PageTransition() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const pageKey = query ? `${pathname}?${query}` : pathname;

  useEffect(() => {
    // Reset after the router commits the new page, without inheriting smooth anchor scrolling.
    const frame = requestAnimationFrame(() =>
      window.scrollTo({ top: 0, left: 0, behavior: "instant" }),
    );
    return () => cancelAnimationFrame(frame);
  }, [pageKey]);

  return <div className="page-transition" key={pageKey} aria-hidden="true" />;
}
