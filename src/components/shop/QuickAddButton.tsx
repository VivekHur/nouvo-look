"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useCartDrawer } from "./cart/CartDrawerProvider";

/** Round "add to cart" button on a product card (available items only). */
export function QuickAddButton({ productId, title, inCart }: { productId: string; title: string; inCart: boolean }) {
  const t = useTranslations("cartDrawer");
  const { add, open } = useCartDrawer();
  const [state, setState] = useState<"idle" | "adding" | "error">("idle");
  const [added, setAdded] = useState(inCart);

  useEffect(() => setAdded(inCart), [inCart]);
  useEffect(() => {
    if (state !== "error") return;
    const id = setTimeout(() => setState("idle"), 3000);
    return () => clearTimeout(id);
  }, [state]);

  const base =
    "absolute bottom-2 right-2 z-10 flex h-10 w-10 items-center justify-center rounded-full shadow-md shadow-ink/15 transition active:scale-90 motion-reduce:transition-none";

  if (added) {
    return (
      <button type="button" onClick={open} aria-label={t("inCart", { title })} className={`${base} nl-pop bg-ink text-white`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
          <path d="m5 12.5 4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        disabled={state === "adding"}
        aria-label={t("quickAdd", { title })}
        onClick={async () => {
          setState("adding");
          const r = await add(productId);
          if (r.ok) {
            setAdded(true);
            setState("idle");
          } else setState("error");
        }}
        className={`${base} bg-white/95 text-ink hover:bg-ink hover:text-white disabled:opacity-60`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
          <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          <path d="M12 11.5v5M9.5 14h5" strokeLinecap="round" />
        </svg>
      </button>
      {state === "error" && (
        <p role="alert" className="absolute inset-x-2 bottom-14 z-10 rounded-lg bg-white/95 px-2 py-1.5 text-center text-xs text-rose-700 shadow">
          {t("addError")}
        </p>
      )}
    </>
  );
}
