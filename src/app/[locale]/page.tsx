import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { countActiveFilters, listShopCategories, listShopProductsCumulative, parseShopQuery, type ShopLocale } from "@/server/services/shop";
import { shopSearch } from "@/lib/shop-url";
import { ProductCard } from "@/components/shop/ProductCard";
import { FilterBar } from "@/components/shop/FilterBar";
import { getSessionCartOwner } from "@/server/auth/session";
import { findCart } from "@/server/services/cart";
import { prisma } from "@/server/db";
import { getSessionWishlistOwner } from "@/server/auth/session";
import { wishlistIds } from "@/server/services/wishlist";
import { AutoLoadMore } from "@/components/shop/AutoLoadMore";

export const dynamic = "force-dynamic";

export default async function ShopPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: ShopLocale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const filters = parseShopQuery(await searchParams);
  const [t, th, categories, result] = await Promise.all([
    getTranslations("shop"),
    getTranslations("home"),
    listShopCategories(locale),
    listShopProductsCumulative(filters, locale),
  ]);
  const [cart, saved] = await Promise.all([getSessionCartOwner().then(findCart), getSessionWishlistOwner().then(wishlistIds)]);
  const inCart = new Set(
    cart ? (await prisma.cartItem.findMany({ where: { cartId: cart.id }, select: { productId: true } })).map((c) => c.productId) : [],
  );
  const from = shopSearch(filters);
  const activeCount = countActiveFilters(filters);
  const isLanding = !filters.q && !filters.category && activeCount === 0 && filters.page === 1;
  const base = { ...filters, page: undefined };

  return (
    <div className="mx-auto max-w-6xl px-4">
      {isLanding && (
        <section className="py-8 text-center sm:py-12">
          <h1 className="font-display text-4xl font-medium leading-tight sm:text-5xl">{th("heroTitle")}</h1>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted sm:text-base">{th("heroSubtitle")}</p>
        </section>
      )}
      {filters.q && (
        <h1 className="pt-6 font-display text-3xl">{t("searchResults", { query: filters.q })}</h1>
      )}

      <nav aria-label={t("category")} className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        <CategoryChip href={`/${shopSearch({ ...base, category: undefined })}`} active={!filters.category}>
          {t("allCategories")}
        </CategoryChip>
        {categories
          .filter((c) => c.count > 0 || c.slug === filters.category)
          .map((c) => (
            <CategoryChip key={c.slug} href={`/${shopSearch({ ...base, category: c.slug })}`} active={filters.category === c.slug}>
              {c.name}
            </CategoryChip>
          ))}
      </nav>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted" aria-live="polite">
            {t("resultCount", { count: result.total })}
          </p>
          {saved.size > 0 && (
            // Phones: the header has no room for a heart icon, so link saved pieces here.
            <Link href="/wishlist" className="rounded-full bg-blush-50 px-3 py-1 text-xs font-medium hover:bg-blush-100 sm:hidden">
              <span aria-hidden="true" className="text-rose-600">♥</span> {t("savedLink", { count: saved.size })}
            </Link>
          )}
        </div>
        <FilterBar
          activeCount={activeCount}
          filters={{
            size: filters.size,
            eu: filters.eu,
            condition: filters.condition,
            min: filters.min,
            max: filters.max,
            sale: filters.sale,
            sort: filters.sort,
            category: filters.category,
            q: filters.q,
          }}
        />
      </div>

      {result.items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-2xl">{t("noResults")}</p>
          <p className="mt-2 text-sm text-muted">{t("noResultsHint")}</p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-rose-700">
            {t("clearFilters")}
          </Link>
        </div>
      ) : (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4">
            {result.items.map((item, i) => (
              <li key={item.id} className={i < 4 ? undefined : "nl-fade-up"} style={i < 4 ? undefined : { animationDelay: `${Math.min(i % 24, 8) * 40}ms` }}>
                <ProductCard item={item} locale={locale} priority={i < 4} from={from} inCart={inCart.has(item.id)} saved={saved.has(item.id)} />
              </li>
            ))}
          </ul>
          <div className="mt-10 flex flex-col items-center gap-3">
            <p className="text-xs text-muted">{t("showing", { shown: result.items.length, total: result.total })}</p>
            {result.hasMore && (
              <AutoLoadMore href={`/${shopSearch({ ...filters, page: filters.page + 1 })}`} label={t("showMore")} loadingLabel={t("loading")} />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function CategoryChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      scroll={false}
      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm transition ${active ? "bg-ink text-white" : "bg-blush-50 hover:bg-blush-100"}`}
    >
      {children}
    </Link>
  );
}
