"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

/** Fired on window when a piece is saved (Mimi cheers). */
export const WISH_ADDED_EVENT = "nl:wish-added";

/** Heart toggle: saves a piece to the visitor's wishlist (guest list or account). */
export function WishlistButton({
  productId,
  title,
  saved: initial,
  variant = "card",
}: {
  productId: string;
  title: string;
  saved: boolean;
  variant?: "card" | "page";
}) {
  const t = useTranslations("wishlist");
  const router = useRouter();
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => setSaved(initial), [initial]);
  useEffect(() => {
    if (!error) return;
    const id = setTimeout(() => setError(false), 3000);
    return () => clearTimeout(id);
  }, [error]);

  async function toggle() {
    const next = !saved;
    setSaved(next);
    setBusy(true);
    setError(false);
    try {
      const res = next
        ? await fetch("/api/v1/wishlist/items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId }) })
        : await fetch(`/api/v1/wishlist/items/${encodeURIComponent(productId)}`, { method: "DELETE" });
      if (!res.ok) throw new Error(String(res.status));
      if (next) window.dispatchEvent(new CustomEvent(WISH_ADDED_EVENT));
      router.refresh();
    } catch {
      setSaved(!next);
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  const heart = (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" className={saved ? "nl-pop" : undefined}>
      <path
        d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2Z"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );

  const label = saved ? t("unsave", { title }) : t("save", { title });

  if (variant === "page") {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={toggle}
          disabled={busy}
          aria-pressed={saved}
          aria-label={label}
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition active:scale-90 motion-reduce:transition-none ${saved ? "border-rose-600 bg-blush-50 text-rose-600" : "border-ink/20 text-ink hover:border-ink"}`}
        >
          {heart}
        </button>
        {error && (
          <p role="alert" className="absolute right-0 top-14 z-10 w-56 rounded-lg bg-white px-3 py-2 text-xs text-rose-700 shadow">
            {t("error")}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-pressed={saved}
        aria-label={label}
        className={`absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 shadow-sm shadow-ink/10 transition active:scale-90 motion-reduce:transition-none ${saved ? "text-rose-600" : "text-ink hover:text-rose-600"}`}
      >
        {heart}
      </button>
      {error && (
        <p role="alert" className="absolute inset-x-2 top-12 z-10 rounded-lg bg-white/95 px-2 py-1.5 text-center text-xs text-rose-700 shadow">
          {t("error")}
        </p>
      )}
    </>
  );
}
