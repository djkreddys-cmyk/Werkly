"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { careerGuides } from "@/lib/career-guides";

const googleAdSenseClientId = "ca-pub-7220106906849353";

function isContentPage(pathname: string) {
  return (
    pathname === "/" ||
    pathname === "/about" ||
    pathname === "/services" ||
    pathname === "/career-guides" ||
    careerGuides.some(guide => pathname === `/career-guides/${guide.slug}`)
  );
}

export function AdSenseScript() {
  const pathname = usePathname();

  if (!isContentPage(pathname)) {
    return null;
  }

  return (
    <Script
      id="werkly-adsense"
      async
      strategy="afterInteractive"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${googleAdSenseClientId}`}
      crossOrigin="anonymous"
    />
  );
}
