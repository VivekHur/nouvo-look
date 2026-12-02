import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSessionCartOwner, getSessionClaims, getSessionWishlistOwner } from "@/server/auth/session";
import { findCart } from "@/server/services/cart";
import { findWishlist, wishlistView } from "@/server/services/wishlist";
import type { ShopLocale } from "@/server/services/shop";
import { prisma } from "@/server/db";
import { ProductCard } from "@/components/shop/ProductCard";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "wishlist" });
  return { title: t("title"), robots: { index: false } };
}

export default async function WishlistPage({ params }: { params: Promise<{ locale: ShopLocale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [wishlist, cart, claims, t] = await Promise.all([
    getSessionWishlistOwner().then(findWishlist),
    getSessionCartOwner().then(findCart),
    getSessionClaims(),
    getTranslations("wishlist"),
  ]);
  const view = await wishlistView(wishlist?.id ?? null, locale);
  const inCart = new Set(
    cart ? (await prisma.cartItem.findMany({ where: { cartId: cart.id }, select: { productId: true } })).map((c) => c.productId) : [],
  );
  const guest = claims?.role !== "CUSTOMER";

  if (view.items.length === 0) {
    return (
      <div className="mx-auto max-w-md px-4 py-24 text-center">
        <h1 className="font-display text-4xl">{t("title")}</h1>
        <p className="mt-3 font-medium">{t("empty")}</p>
        <p className="mt-1 text-sm text-muted">{t("emptyHint")}</p>
        <Link href="/" className="mt-8 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-rose-700">
          {t("browse")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10">
      <h1 className="pt-6 font-display text-4xl">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("intro")}</p>
      {guest && (
        <p className="mt-3 text-sm">
          <Link href="/account/login?next=/wishlist" className="underline underline-offset-2 hover:text-rose-700">
            {t("guestNote")}
          </Link>
        </p>
      )}
      <ul className="mt-6 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
        {view.items.map((item, i) => (
          <li key={item.id}>
            <ProductCard item={item} locale={locale} priority={i < 4} inCart={inCart.has(item.id)} saved />
          </li>
        ))}
      </ul>
    </div>
  );
}
