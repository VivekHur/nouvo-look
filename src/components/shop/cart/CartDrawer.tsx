"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatSizes } from "@/lib/sizes";
import { Price } from "../Price";
import { OrderTotals } from "../OrderTotals";
import { BagIcon, useCartDrawer } from "./CartDrawerProvider";

export function CartDrawer() {
  const t = useTranslations("cartDrawer");
  const tc = useTranslations("cart");
  const tp = useTranslations("product");
  const locale = useLocale();
  const { isOpen, close, cart, loading, remove } = useCartDrawer();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    headingRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  const items = cart?.items ?? [];

  return (
    <>
      {/* Phones and tablets: dim the page behind the drawer. */}
      <div
        aria-hidden="true"
        onClick={close}
        className={`fixed inset-0 z-40 bg-ink/30 transition-opacity duration-300 motion-reduce:transition-none lg:hidden ${isOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      />
      <aside
        role="dialog"
        aria-labelledby="cart-drawer-title"
        aria-hidden={!isOpen}
        inert={!isOpen}
        className={`fixed right-0 top-0 z-40 flex h-dvh w-[min(360px,88vw)] flex-col border-l border-line bg-white transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none ${isOpen ? "translate-x-0 shadow-2xl shadow-ink/10 lg:shadow-none" : "invisible translate-x-full"}`}
      >
        {/* Collapse tab on the drawer's edge (wide screens). */}
        <button
          type="button"
          onClick={close}
          aria-label={t("hide")}
          className={`absolute -left-8 top-1/2 hidden h-16 w-8 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-line bg-white text-muted hover:text-ink ${isOpen ? "lg:flex" : ""}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>

        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 id="cart-drawer-title" ref={headingRef} tabIndex={-1} className="flex items-center gap-2 font-display text-2xl outline-none">
            <BagIcon size={18} /> {tc("title")}
          </h2>
          <button type="button" onClick={close} aria-label={t("close")} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-blush-50">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5">
          {!cart && loading && <p className="py-10 text-center text-sm text-muted">{t("loading")}</p>}
          {cart && items.length === 0 && (
            <div className="py-14 text-center">
              <p className="text-sm text-muted">{tc("empty")}</p>
              <button type="button" onClick={close} className="mt-5 rounded-full border border-ink px-5 py-2.5 text-sm hover:bg-ink hover:text-white">
                {tc("keepShopping")}
              </button>
            </div>
          )}
          {items.length > 0 && (
            <ul className="divide-y divide-line">
              {items.map((item) => (
                <li key={item.productId} className={`nl-fade-up flex gap-3 py-4 ${removing === item.productId ? "opacity-50" : ""}`}>
                  <Link href={`/product/${item.slug}`} onClick={close} className="h-24 w-18 shrink-0 overflow-hidden rounded-xl bg-blush-50">
                    {item.imageUrl && <img src={item.imageUrl} alt="" className={`h-full w-full object-cover ${item.available ? "" : "opacity-50 grayscale"}`} />}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${item.slug}`} onClick={close} className="line-clamp-2 text-sm hover:underline">
                      {item.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted">
                      {[formatSizes(item.letterSizes), item.euSizes.length ? `EU ${formatSizes(item.euSizes)}` : ""].filter(Boolean).join(" · ")}
                    </p>
                    <p className={`mt-1 text-sm ${item.available ? "" : "text-muted line-through"}`}>
                      <Price pricing={item.pricing} locale={locale} wasLabel={tp("wasPrice")} />
                    </p>
                    {item.reason && <p className="mt-1.5 rounded-lg bg-blush-100 px-2.5 py-1.5 text-xs text-rose-700">{tc(`unavailable.${item.reason}`)}</p>}
                    <button
                      type="button"
                      disabled={removing === item.productId}
                      onClick={async () => {
                        setRemoving(item.productId);
                        await remove(item.productId);
                        setRemoving(null);
                      }}
                      className="mt-1.5 text-xs text-muted underline underline-offset-2 hover:text-ink disabled:opacity-50"
                    >
                      {removing === item.productId ? tc("removing") : tc("remove")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart && items.length > 0 && (
          <div className="space-y-3 border-t border-line bg-blush-50 px-5 py-4">
            {cart.availableCount > 0 && (
              <OrderTotals
                subtotal={cart.subtotal}
                discountTotal={cart.discountTotal}
                deliveryFee={cart.deliveryFee}
                total={cart.total}
                locale={locale}
                labels={{ subtotal: tc("subtotal"), discount: tc("discount"), delivery: tc("delivery"), total: tc("total") }}
              />
            )}
            {cart.availableCount < items.length && <p className="text-xs text-muted">{tc("unavailableNote")}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Link href="/cart" onClick={close} className="rounded-full border border-ink py-3 text-center text-sm font-medium hover:bg-ink hover:text-white">
                {t("viewCart")}
              </Link>
              {cart.canCheckout ? (
                <Link href="/checkout" onClick={close} className="rounded-full bg-ink py-3 text-center text-sm font-medium text-white hover:bg-rose-700">
                  {tc("checkout")}
                </Link>
              ) : (
                <span aria-disabled="true" className="rounded-full bg-ink/40 py-3 text-center text-sm font-medium text-white">
                  {tc("checkout")}
                </span>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
