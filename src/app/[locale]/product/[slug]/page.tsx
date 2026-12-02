import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getShopProduct, shopBackSearch, similarProducts, type ShopLocale } from "@/server/services/shop";
import { formatSizes } from "@/lib/sizes";
import { Price } from "@/components/shop/Price";
import { StatusBadges } from "@/components/shop/Badges";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { AddToCartButton } from "@/components/shop/AddToCartButton";
import { getSessionCartOwner, getSessionWishlistOwner } from "@/server/auth/session";
import { wishlistIds } from "@/server/services/wishlist";
import { formatRs } from "@/lib/money";
import { WishlistButton } from "@/components/shop/WishlistButton";
import { ShareButton } from "@/components/shop/ShareButton";
import { ProductCard } from "@/components/shop/ProductCard";
import { findCart } from "@/server/services/cart";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{ locale: ShopLocale; slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale, slug } = await params;
  const p = await getShopProduct(slug, locale);
  if (!p) return {};
  const description = p.description.replace(/\s+/g, " ").slice(0, 160);
  return {
    title: p.title,
    description,
    alternates: { canonical: `/${locale}/product/${p.slug}`, languages: { en: `/en/product/${p.slug}`, fr: `/fr/product/${p.slug}` } },
    openGraph: { title: p.title, description, images: p.images[0] ? [{ url: p.images[0].url, width: p.images[0].width, height: p.images[0].height }] : [] },
  };
}

export default async function ProductPage({ params, searchParams }: Params) {
  const { locale, slug } = await params;
  // "Back to shop" returns to the filtered list the visitor came from.
  const backHref = `/${shopBackSearch((await searchParams).from)}`;
  setRequestLocale(locale);
  const p = await getShopProduct(slug, locale);
  if (!p) notFound();
  const [cart, saved, similar] = await Promise.all([
    getSessionCartOwner().then(findCart),
    getSessionWishlistOwner().then(wishlistIds),
    similarProducts(p, locale),
  ]);
  const cartIds = new Set(
    cart ? (await prisma.cartItem.findMany({ where: { cartId: cart.id }, select: { productId: true } })).map((c) => c.productId) : [],
  );
  const inCart = cartIds.has(p.id);
  const [t, tc, tch, tm] = await Promise.all([
    getTranslations("product"),
    getTranslations("condition"),
    getTranslations("conditionHelp"),
    getTranslations("measurement"),
  ]);

  const appUrl = process.env.APP_URL || "http://localhost:3001";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.title,
    description: p.description,
    image: p.images.map((i) => `${appUrl}${i.url}`),
    ...(p.brand ? { brand: { "@type": "Brand", name: p.brand } } : {}),
    itemCondition: p.condition === "NEW_WITH_TAGS" ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
    offers: {
      "@type": "Offer",
      price: p.pricing.finalPrice,
      priceCurrency: "MUR",
      availability: p.status === "AVAILABLE" ? "https://schema.org/InStock" : p.status === "RESERVED" ? "https://schema.org/LimitedAvailability" : "https://schema.org/SoldOut",
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Link href={backHref} className="text-sm text-muted hover:text-ink">
        ← {t("back")}
      </Link>

      <div className="mt-3 grid gap-6 md:grid-cols-2 md:gap-10">
        <div className="-mx-4 sm:mx-0">
          <div className="relative">
            <ProductGallery images={p.images} alt={p.title} photoLabel={t("photo", { index: "{index}", total: "{total}" })} zoomHint={t("zoomHint")} />
            <div className="absolute left-3 top-3 sm:left-3">
              <StatusBadges status={p.status} discountPercent={p.discountPercent} isNew={p.isNew} />
            </div>
          </div>
        </div>

        <div className="md:sticky md:top-24 md:self-start">
          <p className="text-xs uppercase tracking-widest text-muted">{[p.category?.name, p.brand].filter(Boolean).join(" · ")}</p>
          <h1 className="mt-1 font-display text-3xl font-medium leading-tight sm:text-4xl">{p.title}</h1>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Price pricing={p.pricing} locale={locale} size="lg" wasLabel={t("wasPrice")} />
            <div className="flex shrink-0 gap-2">
              <WishlistButton productId={p.id} title={p.title} saved={saved.has(p.id)} variant="page" />
              <ShareButton url={`/${locale}/product/${p.slug}`} text={t("shareText", { title: p.title, price: formatRs(p.pricing.finalPrice, locale) })} />
            </div>
          </div>

          <dl className="mt-5 flex flex-wrap gap-2 text-sm">
            {p.letterSizes.length > 0 && (
              <div className="rounded-full bg-blush-50 px-4 py-2">
                <dt className="inline text-muted">{t("size")} </dt>
                <dd className="inline font-medium">{formatSizes(p.letterSizes)}</dd>
              </div>
            )}
            {p.euSizes.length > 0 && (
              <div className="rounded-full bg-blush-50 px-4 py-2">
                <dt className="inline text-muted">{t("euSize")} </dt>
                <dd className="inline font-medium">{formatSizes(p.euSizes)}</dd>
              </div>
            )}
            {p.condition && (
              <div className="rounded-full bg-blush-50 px-4 py-2">
                <dt className="sr-only">{t("condition")}</dt>
                <dd className="inline font-medium">{tc(p.condition)}</dd>
              </div>
            )}
          </dl>
          {p.sizeNotes && (
            <p className="mt-3 text-sm">
              <span className="text-muted">{t("sizeNotes")}: </span>
              {p.sizeNotes}
            </p>
          )}

          <div className="mt-6">
            {p.status === "AVAILABLE" && (
              <>
                <AddToCartButton productId={p.id} initialInCart={inCart} />
                <p className="mt-3 text-center text-xs text-muted">{t("oneOfAKind")}</p>
              </>
            )}
            {p.status === "RESERVED" && <p className="rounded-2xl bg-blush-50 px-4 py-3 text-sm">{t("reservedText")}</p>}
            {p.status === "SOLD" && <p className="rounded-2xl bg-blush-50 px-4 py-3 text-sm">{t("soldText")}</p>}
          </div>

          <div className="mt-4 rounded-2xl border border-line px-4 py-3 text-sm">
            <p className="font-medium">{t("finalSaleTitle")}</p>
            <p className="mt-0.5 text-muted">{t("finalSaleText")}</p>
          </div>

          {p.description && (
            <section className="mt-8">
              <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("description")}</h2>
              <p className="mt-2 whitespace-pre-line leading-relaxed">{p.description}</p>
            </section>
          )}

          {p.measurements.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("measurements")}</h2>
              <table className="mt-2 w-full text-sm">
                <tbody>
                  {p.measurements.map((m) => (
                    <tr key={m.key} className="border-b border-line last:border-0">
                      <th scope="row" className="py-2 text-left font-normal text-muted">
                        {tm(m.key)}
                      </th>
                      <td className="py-2 text-right font-medium">{m.cm.toLocaleString(locale === "fr" ? "fr-FR" : "en-US")} cm</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-xs text-muted">{t("measurementsHint")}</p>
            </section>
          )}

          <section className="mt-8">
            <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("details")}</h2>
            <dl className="mt-2 divide-y divide-line text-sm">
              {p.condition && (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted">{t("condition")}</dt>
                  <dd className="text-right">
                    <span className="font-medium">{tc(p.condition)}</span>
                    <span className="block text-xs text-muted">{tch(p.condition)}</span>
                  </dd>
                </div>
              )}
              {p.brand && (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted">{t("brand")}</dt>
                  <dd className="font-medium">{p.brand}</dd>
                </div>
              )}
              {p.category && (
                <div className="flex justify-between gap-4 py-2">
                  <dt className="text-muted">{t("category")}</dt>
                  <dd>
                    <Link href={`/?category=${p.category.slug}`} className="font-medium underline-offset-2 hover:underline">
                      {p.category.name}
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>

      {similar.length > 0 && (
        <section className="mt-14" aria-labelledby="similar-title">
          <h2 id="similar-title" className="font-display text-2xl">
            {t("similar")}
          </h2>
          <ul className="-mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:gap-5 sm:px-0">
            {similar.map((item) => (
              <li key={item.id} className="w-[42vw] max-w-[220px] shrink-0 snap-start sm:w-[200px]">
                <ProductCard item={item} locale={locale} inCart={cartIds.has(item.id)} saved={saved.has(item.id)} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
