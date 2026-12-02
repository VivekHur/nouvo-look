import { Link } from "@/i18n/navigation";
import type { ShopCard } from "@/server/services/shop";
import { formatSizes } from "@/lib/sizes";
import { Price } from "./Price";
import { StatusBadges } from "./Badges";
import { QuickAddButton } from "./QuickAddButton";
import { WishlistButton } from "./WishlistButton";

type Props = {
  item: ShopCard;
  locale: string;
  priority?: boolean;
  /** The current shop query, so the product page's "Back to shop" keeps the filters. */
  from?: string;
  inCart?: boolean;
  /** In the visitor's wishlist (filled heart). */
  saved?: boolean;
};

export function ProductCard({ item, locale, priority = false, from, inCart = false, saved = false }: Props) {
  const sizes = [formatSizes(item.letterSizes), item.euSizes.length ? `EU ${formatSizes(item.euSizes)}` : ""].filter(Boolean).join(" · ");
  const unavailable = item.status !== "AVAILABLE";
  const href = `/product/${item.slug}${from ? `?from=${encodeURIComponent(from)}` : ""}`;
  return (
    <div className="relative" data-mimi-card data-available={item.status === "AVAILABLE" ? "1" : undefined}>
      <Link href={href} className="group block">
        <div data-mimi-img className="relative z-[1] aspect-[3/4] overflow-hidden rounded-2xl bg-blush-50 transition-shadow duration-300 group-hover:shadow-lg group-hover:shadow-ink/10 motion-reduce:transition-none">
          {item.image && (
            <img
              src={item.image.thumbUrl}
              srcSet={`${item.image.thumbUrl} 600w, ${item.image.url} 1600w`}
              sizes="(min-width: 1024px) 280px, (min-width: 640px) 33vw, 50vw"
              alt={item.title}
              width={item.image.width}
              height={item.image.height}
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : "auto"}
              decoding="async"
              className={`h-full w-full object-cover transition duration-500 group-hover:scale-[1.03] ${unavailable ? "opacity-60" : ""}`}
            />
          )}
          <div className="absolute left-2 right-12 top-2">
            <StatusBadges status={item.status} discountPercent={item.discountPercent} isNew={item.isNew} />
          </div>
        </div>
        <div className="mt-2 px-0.5">
          <p className="line-clamp-1 text-sm">{item.title}</p>
          <p className="line-clamp-1 text-xs text-muted">{[sizes, item.brand].filter(Boolean).join(" · ")}</p>
          <p className="mt-0.5 text-sm">
            <Price pricing={item.pricing} locale={locale} />
          </p>
        </div>
      </Link>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[3/4] [&>*]:pointer-events-auto">
        <WishlistButton productId={item.id} title={item.title} saved={saved} />
        {item.status === "AVAILABLE" && <QuickAddButton productId={item.id} title={item.title} inCart={inCart} />}
      </div>
    </div>
  );
}
