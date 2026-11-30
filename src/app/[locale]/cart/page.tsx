import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSessionCartOwner } from "@/server/auth/session";
import { cartView, findCart } from "@/server/services/cart";
import type { ShopLocale } from "@/server/services/shop";
import { formatSizes } from "@/lib/sizes";
import { Price } from "@/components/shop/Price";
import { RemoveFromCart } from "@/components/shop/RemoveFromCart";
import { OrderTotals } from "@/components/shop/OrderTotals";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "cart" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CartPage({ params }: { params: Promise<{ locale: ShopLocale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const cart = await findCart(await getSessionCartOwner());
  const [view, t, tp] = await Promise.all([cartView(cart?.id ?? null, locale), getTranslations("cart"), getTranslations("product")]);

  if (view.items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-4xl">{t("title")}</h1>
        <p className="mt-3 text-muted">{t("empty")}</p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-rose-700">
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  const hasUnavailable = view.items.some((i) => !i.available);
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <h1 className="font-display text-4xl">{t("title")}</h1>
      <div className="mt-6 grid gap-8 md:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-line border-y border-line">
          {view.items.map((item) => (
            <li key={item.productId} className="flex gap-4 py-4">
              <Link href={`/product/${item.slug}`} className="h-28 w-21 shrink-0 overflow-hidden rounded-xl bg-blush-50">
                {item.imageUrl && <img src={item.imageUrl} alt="" className={`h-full w-full object-cover ${item.available ? "" : "opacity-50 grayscale"}`} />}
              </Link>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-3">
                  <Link href={`/product/${item.slug}`} className="line-clamp-2 text-sm hover:underline">
                    {item.title}
                  </Link>
                  <span className={`shrink-0 text-sm ${item.available ? "" : "text-muted line-through"}`}>
                    <Price pricing={item.pricing} locale={locale} wasLabel={tp("wasPrice")} />
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted">
                  {[formatSizes(item.letterSizes), item.euSizes.length ? `EU ${formatSizes(item.euSizes)}` : ""].filter(Boolean).join(" · ")}
                </p>
                {item.reason && (
                  <p role="alert" className="mt-2 rounded-lg bg-blush-100 px-3 py-2 text-xs text-rose-700">
                    {t(`unavailable.${item.reason}`)}
                  </p>
                )}
                <div className="mt-2">
                  <RemoveFromCart productId={item.productId} />
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="md:sticky md:top-24 md:self-start">
          <div className="rounded-2xl bg-blush-50 p-5">
            {view.availableCount > 0 && (
            <OrderTotals
              subtotal={view.subtotal}
              discountTotal={view.discountTotal}
              deliveryFee={view.deliveryFee}
              total={view.total}
              locale={locale}
              labels={{ subtotal: t("subtotal"), discount: t("discount"), delivery: t("delivery"), total: t("total") }}
            />
            )}
            {hasUnavailable && <p className="mt-3 text-xs text-muted">{t("unavailableNote")}</p>}
            {view.canCheckout ? (
              <Link href="/checkout" className="mt-5 block rounded-full bg-ink py-4 text-center text-sm font-medium text-white hover:bg-rose-700">
                {t("checkout")}
              </Link>
            ) : (
              <span aria-disabled="true" className="mt-5 block cursor-not-allowed rounded-full bg-ink/40 py-4 text-center text-sm font-medium text-white">
                {t("checkout")}
              </span>
            )}
            <p className="mt-4 text-xs text-muted">
              <span className="font-medium text-ink">{tp("finalSaleTitle")}.</span> {tp("finalSaleText")}
            </p>
          </div>
          <Link href="/" className="mt-4 block text-center text-sm text-muted underline underline-offset-2 hover:text-ink">
            {t("keepShopping")}
          </Link>
        </aside>
      </div>
    </div>
  );
}
