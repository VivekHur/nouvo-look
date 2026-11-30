import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { Link } from "@/i18n/navigation";
import { getSessionCartOwner, getSessionUser } from "@/server/auth/session";
import { cartView, findCart } from "@/server/services/cart";
import type { ShopLocale } from "@/server/services/shop";
import { formatSizes } from "@/lib/sizes";
import { formatRs } from "@/lib/money";
import { CheckoutForm } from "@/components/shop/CheckoutForm";
import { OrderTotals } from "@/components/shop/OrderTotals";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "checkout" });
  return { title: t("title"), robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: Promise<{ locale: ShopLocale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [owner, user] = await Promise.all([getSessionCartOwner(), getSessionUser()]);
  const cart = await findCart(owner);
  const view = await cartView(cart?.id ?? null, locale);
  if (!view.canCheckout) redirect({ href: "/cart", locale });

  const [t, tc, tp] = await Promise.all([getTranslations("checkout"), getTranslations("cart"), getTranslations("product")]);
  const items = view.items.filter((i) => i.available);
  const customer = user?.role === "CUSTOMER" ? user : null;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-6">
      <Link href="/cart" className="text-sm text-muted hover:text-ink">
        ← {t("backToCart")}
      </Link>
      <h1 className="mt-2 font-display text-4xl">{t("title")}</h1>
      <div className="mt-6 grid gap-10 md:grid-cols-[1fr_340px]">
        <div className="order-2 md:order-1">
          <CheckoutForm
            productIds={items.map((i) => i.productId)}
            expectedTotal={view.total}
            paymentQrAvailable={view.paymentQrAvailable}
            defaults={{ name: customer?.name ?? "", phone: customer?.phone ?? "", email: customer?.email ?? "" }}
            loggedInEmail={customer?.email ?? null}
          />
        </div>
        <aside className="order-1 md:order-2 md:sticky md:top-24 md:self-start">
          <div className="rounded-2xl bg-blush-50 p-5">
            <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("summary")}</h2>
            <ul className="mt-3 space-y-3">
              {items.map((i) => (
                <li key={i.productId} className="flex gap-3">
                  <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-white">
                    {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="line-clamp-1">{i.title}</p>
                    <p className="text-xs text-muted">{[formatSizes(i.letterSizes), i.euSizes.length ? `EU ${formatSizes(i.euSizes)}` : ""].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className="text-sm">{formatRs(i.pricing.finalPrice, locale)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-4">
              <OrderTotals
                subtotal={view.subtotal}
                discountTotal={view.discountTotal}
                deliveryFee={view.deliveryFee}
                total={view.total}
                locale={locale}
                labels={{ subtotal: tc("subtotal"), discount: tc("discount"), delivery: tc("delivery"), total: tc("total") }}
              />
            </div>
            <p className="mt-4 text-xs text-muted">
              <span className="font-medium text-ink">{tp("finalSaleTitle")}.</span> {tp("finalSaleText")}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
