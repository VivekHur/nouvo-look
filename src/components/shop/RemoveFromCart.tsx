"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

export function RemoveFromCart({ productId }: { productId: string }) {
  const t = useTranslations("cart");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch(`/api/v1/cart/items/${encodeURIComponent(productId)}`, { method: "DELETE" }).catch(() => null);
        router.refresh();
      }}
      className="text-xs text-muted underline underline-offset-2 hover:text-ink disabled:opacity-50"
    >
      {busy ? t("removing") : t("remove")}
    </button>
  );
}
