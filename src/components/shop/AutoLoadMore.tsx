"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Link, useRouter } from "@/i18n/navigation";

/**
 * "Show more" that also loads by itself when it scrolls into view. The page
 * renders pages 1..N on the server, so loading more is a URL change
 * (`replace`, so Back doesn't step through every page). Without JS it's a plain link.
 */
export function AutoLoadMore({ href, label, loadingLabel }: { href: string; label: string; loadingLabel: string }) {
  const router = useRouter();
  const ref = useRef<HTMLAnchorElement>(null);
  const [pending, startTransition] = useTransition();
  const [requested, setRequested] = useState<string | null>(null);
  const loading = pending || requested === href;

  function load() {
    if (requested === href) return;
    setRequested(href);
    startTransition(() => router.replace(href, { scroll: false }));
  }

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && load(), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [href]);

  return (
    <Link
      ref={ref}
      href={href}
      onClick={(e) => {
        e.preventDefault();
        load();
      }}
      aria-busy={loading}
      className="rounded-full border border-ink px-8 py-3 text-sm font-medium hover:bg-ink hover:text-white aria-busy:opacity-60"
    >
      {loading ? loadingLabel : label}
    </Link>
  );
}
