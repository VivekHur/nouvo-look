"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { useCartDrawer } from "./cart/CartDrawerProvider";

export function AddToCartButton({ productId, initialInCart }: { productId: string; initialInCart: boolean }) {
  const t = useTranslations("product");
  const { add: addToCart } = useCartDrawer();
  const [state, setState] = useState<"idle" | "adding" | "added" | "error">(initialInCart ? "added" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  async function add() {
    setState("adding");
    setError(null);
    const r = await addToCart(productId); // also opens the cart drawer
    if (!r.ok) {
      setError(r.message ?? t("addError"));
      setState("error");
      return;
    }
    setState("added");
    setJustAdded(true);
  }

  if (state === "added") {
    return (
      <div className="space-y-2">
        <p className="flex items-center justify-center gap-2 rounded-full bg-blush-50 py-3.5 text-sm font-medium" role="status">
          <span aria-hidden="true">✓</span> {justAdded ? t("addedToCart") : t("inCart")}
        </p>
        <Link href="/cart" className="block w-full rounded-full bg-ink py-4 text-center text-sm font-medium text-white hover:bg-rose-700">
          {t("viewCart")}
        </Link>
      </div>
    );
  }

  return (
    <div>
      <button
        type="button"
        onClick={add}
        disabled={state === "adding"}
        className="w-full rounded-full bg-ink py-4 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
      >
        {state === "adding" ? t("adding") : t("addToCart")}
      </button>
      {error && (
        <p role="alert" className="mt-2 text-center text-sm text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
