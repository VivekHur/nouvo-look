"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";

export function AddToCartButton({ productId, initialInCart }: { productId: string; initialInCart: boolean }) {
  const t = useTranslations("product");
  const router = useRouter();
  const [state, setState] = useState<"idle" | "adding" | "added" | "error">(initialInCart ? "added" : "idle");
  const [error, setError] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);

  async function add() {
    setState("adding");
    setError(null);
    try {
      const res = await fetch("/api/v1/cart/items", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        setError(res.status === 409 || res.status === 404 ? (data?.error?.message ?? t("addError")) : t("addError"));
        setState("error");
        router.refresh();
        return;
      }
      setState("added");
      setJustAdded(true);
      router.refresh(); // updates the cart count in the header
    } catch {
      setError(t("addError"));
      setState("error");
    }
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
