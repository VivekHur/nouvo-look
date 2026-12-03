"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { CartView } from "@/server/services/cart";
import { CartDrawer } from "./CartDrawer";

/** Fired on window after an item is added to the cart (the mascot listens). */
export const CART_ADDED_EVENT = "nl:cart-added";

type AddResult = { ok: true } | { ok: false; message: string | null };

type CartDrawerCtx = {
  isOpen: boolean;
  count: number;
  cart: CartView | null;
  loading: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
  add: (productId: string) => Promise<AddResult>;
  remove: (productId: string) => Promise<void>;
};

const Ctx = createContext<CartDrawerCtx | null>(null);

export function useCartDrawer() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCartDrawer must be used inside CartDrawerProvider");
  return ctx;
}

const STORAGE_KEY = "nl_cart_drawer";
const DESKTOP = "(min-width: 1024px)";

function remember(open: boolean) {
  try {
    if (window.matchMedia(DESKTOP).matches) localStorage.setItem(STORAGE_KEY, open ? "open" : "closed");
  } catch {
    /* storage unavailable: nothing to remember */
  }
}

/**
 * Slide-out cart. On wide screens it pushes the page to the left and remembers
 * whether it was left open; on phones it overlays the page.
 * `count` comes from the server layout, so router.refresh() keeps it current.
 */
export function CartDrawerProvider({ count, children }: { count: number; children: React.ReactNode }) {
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [cart, setCart] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(false);

  // The cart and checkout pages already show the cart in full.
  const hidden = pathname === "/cart" || pathname.startsWith("/checkout");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/cart?locale=${locale}`, { cache: "no-store" });
      if (res.ok) setCart(await res.json());
    } finally {
      setLoading(false);
    }
  }, [locale]);

  const open = useCallback(() => {
    setIsOpen(true);
    remember(true);
    void load();
  }, [load]);
  const close = useCallback(() => {
    setIsOpen(false);
    remember(false);
  }, []);
  const toggle = useCallback(() => (isOpen ? close() : open()), [isOpen, open, close]);

  // Restore a drawer the visitor left open (wide screens only).
  useEffect(() => {
    try {
      if (window.matchMedia(DESKTOP).matches && localStorage.getItem(STORAGE_KEY) === "open") {
        setIsOpen(true);
        void load();
      }
    } catch {
      /* ignore */
    }
  }, [load]);

  // Keep the open drawer in sync when the count changes elsewhere (cart page, another tab action).
  useEffect(() => {
    if (isOpen && cart && cart.items.length !== count) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const add = useCallback(
    async (productId: string): Promise<AddResult> => {
      try {
        const res = await fetch(`/api/v1/cart/items?locale=${locale}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ productId }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          router.refresh();
          return { ok: false, message: res.status === 409 || res.status === 404 ? (data?.error?.message ?? null) : null };
        }
        setCart(data);
        setIsOpen(true);
        remember(true);
        window.dispatchEvent(new CustomEvent(CART_ADDED_EVENT, { detail: { productId } }));
        router.refresh(); // header count and "in cart" marks
        return { ok: true };
      } catch {
        return { ok: false, message: null };
      }
    },
    [locale, router],
  );

  const remove = useCallback(
    async (productId: string) => {
      const res = await fetch(`/api/v1/cart/items/${encodeURIComponent(productId)}?locale=${locale}`, { method: "DELETE" }).catch(() => null);
      if (res?.ok) setCart(await res.json());
      router.refresh();
    },
    [locale, router],
  );

  const value = useMemo(
    () => ({ isOpen: isOpen && !hidden, count, cart, loading, open, close, toggle, add, remove }),
    [isOpen, hidden, count, cart, loading, open, close, toggle, add, remove],
  );

  return (
    <Ctx.Provider value={value}>
      <div
        className={`flex min-h-dvh flex-col transition-[margin] duration-300 ease-out motion-reduce:transition-none ${value.isOpen ? "lg:mr-[360px]" : ""}`}
      >
        {children}
      </div>
      {!hidden && <CartDrawer />}
      {!hidden && <FloatingCartButton />}
    </Ctx.Provider>
  );
}

/** Header cart icon: a real link to /cart that opens the drawer instead when JS runs. */
export function CartButton() {
  const t = useTranslations("nav");
  const { count, toggle, isOpen } = useCartDrawer();
  const pathname = usePathname();
  const onCartPage = pathname === "/cart" || pathname.startsWith("/checkout");
  return (
    <Link
      href="/cart"
      aria-label={t("cartCount", { count })}
      aria-expanded={onCartPage ? undefined : isOpen}
      onClick={(e) => {
        if (onCartPage || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        toggle();
      }}
      className="relative flex h-10 w-7 min-[360px]:w-8 items-center justify-center rounded-full hover:bg-blush-50 sm:w-10"
    >
      <BagIcon />
      {count > 0 && (
        <span
          key={count}
          className="nl-pop absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white"
        >
          {count}
        </span>
      )}
    </Link>
  );
}

/** Floating bag button shown while the drawer is closed and the cart has items. */
function FloatingCartButton() {
  const t = useTranslations("cartDrawer");
  const { count, isOpen, open } = useCartDrawer();
  if (count === 0 || isOpen) return null;
  return (
    <button
      type="button"
      onClick={open}
      data-cart-tab
      aria-label={t("show", { count })}
      className="nl-float-in fixed bottom-5 right-4 z-30 flex items-center gap-2 rounded-full bg-ink py-3 pl-4 pr-5 text-sm font-medium text-white shadow-lg shadow-ink/20 transition hover:bg-rose-700 lg:bottom-auto lg:right-0 lg:top-1/2 lg:-translate-y-1/2 lg:rounded-r-none lg:py-4 lg:pl-4 lg:pr-3"
    >
      <BagIcon />
      <span key={count} className="nl-pop">
        {count}
      </span>
    </button>
  );
}

export function BagIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M6 8h12l-1 12H7L6 8Z" strokeLinejoin="round" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}
