import { Link } from "@/i18n/navigation";
import type { ShopCard } from "@/server/services/shop";
import { formatSizes } from "@/lib/sizes";
import { Price } from "./Price";
import { StatusBadges } from "./Badges";

export function ProductCard({ item, locale, priority = false }: { item: ShopCard; locale: string; priority?: boolean }) {
  const sizes = [formatSizes(item.letterSizes), item.euSizes.length ? `EU ${formatSizes(item.euSizes)}` : ""].filter(Boolean).join(" · ");
  const unavailable = item.status !== "AVAILABLE";
  return (
    <Link href={`/product/${item.slug}`} className="group block">
      <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-blush-50">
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
        <div className="absolute left-2 top-2">
          <StatusBadges status={item.status} discountPercent={item.discountPercent} />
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
  );
}
