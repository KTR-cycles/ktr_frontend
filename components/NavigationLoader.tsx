"use client";

import { useEffect, useState, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import LoadingSpinner from "./LoadingSpinner";

function NavigationLoaderContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [navLoading, setNavLoading] = useState(false);

  // Route change reset
  useEffect(() => {
    setNavLoading(false);
  }, [pathname, searchParams]);

  // Safety timeout so navigation overlay never gets stuck if route didn't change
  useEffect(() => {
    if (!navLoading) return;
    const timeout = setTimeout(() => setNavLoading(false), 5000);
    return () => clearTimeout(timeout);
  }, [navLoading]);

  // Click listener for link navigation (CSR transitions)
  useEffect(() => {
    const handleAnchorClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const anchor = target.closest("a");
      if (anchor && anchor.href) {
        try {
          const targetUrl = new URL(anchor.href, window.location.href);
          if (
            targetUrl.origin === window.location.origin &&
            (targetUrl.pathname !== window.location.pathname || targetUrl.search !== window.location.search) &&
            !anchor.target &&
            !anchor.getAttribute("href")?.startsWith("#") &&
            !event.ctrlKey &&
            !event.metaKey
          ) {
            setNavLoading(true);
          }
        } catch {
          // Ignore invalid URLs
        }
      }
    };

    document.addEventListener("click", handleAnchorClick);
    return () => {
      document.removeEventListener("click", handleAnchorClick);
    };
  }, []);

  if (!navLoading) return null;

  return <LoadingSpinner fullscreen />;
}

export default function NavigationLoader() {
  return (
    <Suspense fallback={null}>
      <NavigationLoaderContent />
    </Suspense>
  );
}
