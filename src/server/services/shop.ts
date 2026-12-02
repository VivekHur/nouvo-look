import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { z } from "@/server/http/zod";
import { mediaUrl } from "@/server/storage";
import { computePrice, type PriceResult } from "@/lib/pricing";
import { EU_SIZES, LETTER_SIZES } from "@/lib/sizes";
import { shopSearch } from "@/lib/shop-url";
import { getSettings } from "./settings";

/**
 * What customers see in the shop.
 * Visible = not deleted AND (on sale OR reserved OR sold within the last
 * `soldVisibleDays` days). Computed at query time: no scheduled job needed.
 */

export type ShopLocale = "en" | "fr";
export const SHOP_PAGE_SIZE = 24;

const csv = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.split(",").map((s) => s.trim()).filter(Boolean) : Array.isArray(v) ? v : []),
    z.array(item).max(10),
  );

const optionalInt = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? undefined : Number(v)),
  z.number().int().min(0).max(1_000_000).optional(),
);

/** Shop filters, as used in the URL and the public API (comma-separated lists). */
export const ShopQuery = z
  .object({
    category: z.string().trim().max(80).optional().openapi({ description: "Category slug" }),
    size: csv(z.enum(LETTER_SIZES)).catch([]).openapi({ description: "Letter sizes, comma-separated (e.g. S,M)" }),
    eu: csv(z.coerce.number().int().refine((n) => (EU_SIZES as readonly number[]).includes(n)))
      .catch([])
      .openapi({ description: "EU sizes, comma-separated (e.g. 36,38)" }),
    min: optionalInt.catch(undefined).openapi({ description: "Minimum price (Rs), on the current (discounted) price" }),
    max: optionalInt.catch(undefined).openapi({ description: "Maximum price (Rs), on the current (discounted) price" }),
    condition: csv(z.enum(["NEW_WITH_TAGS", "LIKE_NEW", "GOOD", "FAIR"])).catch([]),
    sale: z.preprocess((v) => v === "1" || v === "true" || v === true, z.boolean()).catch(false),
    sort: z.enum(["newest", "price_asc", "price_desc"]).catch("newest"),
    q: z.string().trim().max(80).optional().catch(undefined),
    page: z.coerce.number().int().min(1).max(200).catch(1),
  });

export type ShopFilters = z.infer<typeof ShopQuery>;

export function parseShopQuery(params: Record<string, string | string[] | undefined>): ShopFilters {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return ShopQuery.parse(flat);
}

/**
 * The shop query a product page should go "back" to, from its `?from=` value.
 * Re-parsed and rebuilt, so only valid shop filters survive (never a foreign URL).
 */
export function shopBackSearch(from: string | string[] | undefined): string {
  const raw = Array.isArray(from) ? from[0] : from;
  if (!raw) return "";
  const params = new URLSearchParams(raw.startsWith("?") ? raw.slice(1) : raw);
  return shopSearch(parseShopQuery(Object.fromEntries(params)));
}

/** Number of active filters (for the "Filters (3)" button). */
export function countActiveFilters(f: ShopFilters) {
  return f.size.length + f.eu.length + f.condition.length + (f.min !== undefined ? 1 : 0) + (f.max !== undefined ? 1 : 0) + (f.sale ? 1 : 0);
}

/** What the shop may show, and since when a piece counts as "New" (null = badge off). */
export async function shopVisibility(now: Date): Promise<{ where: Prisma.ProductWhereInput; newSince: Date | null }> {
  const { soldVisibleDays, newBadgeDays } = await getSettings();
  const soldSince = new Date(now.getTime() - soldVisibleDays * 86_400_000);
  return {
    where: {
      deletedAt: null,
      OR: [{ status: { in: ["AVAILABLE", "RESERVED"] } }, { status: "SOLD", soldAt: { gte: soldSince } }],
    },
    newSince: newBadgeDays > 0 ? new Date(now.getTime() - newBadgeDays * 86_400_000) : null,
  };
}

async function visibleWhere(now: Date): Promise<Prisma.ProductWhereInput> {
  return (await shopVisibility(now)).where;
}

/** A piece is "New" while available and published within the admin's newBadgeDays. */
export const isNewPiece = (p: { status: string; publishedAt: Date | null }, newSince: Date | null) =>
  !!newSince && p.status === "AVAILABLE" && !!p.publishedAt && p.publishedAt >= newSince;

export const cardSelect = {
  id: true,
  slug: true,
  titleEn: true,
  titleFr: true,
  brand: true,
  letterSizes: true,
  euSizes: true,
  condition: true,
  status: true,
  price: true,
  discountType: true,
  discountValue: true,
  discountStartsAt: true,
  discountEndsAt: true,
  publishedAt: true,
  createdAt: true,
  category: { select: { slug: true, nameEn: true, nameFr: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { keyLarge: true, keyThumb: true, width: true, height: true } },
} satisfies Prisma.ProductSelect;

export type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type ShopStatus = "AVAILABLE" | "RESERVED" | "SOLD";

export type ShopCard = {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  category: { slug: string; name: string } | null;
  letterSizes: string[];
  euSizes: number[];
  condition: string | null;
  status: ShopStatus;
  pricing: PriceResult;
  discountPercent: number;
  isNew: boolean;
  image: { url: string; thumbUrl: string; width: number; height: number } | null;
};

const localized = (en: string, fr: string | null | undefined, locale: ShopLocale) => (locale === "fr" && fr?.trim() ? fr : en);

export function toCard(p: CardRow, locale: ShopLocale, now: Date, newSince: Date | null = null): ShopCard {
  const pricing = computePrice(p, now);
  const img = p.images[0];
  return {
    id: p.id,
    slug: p.slug,
    title: localized(p.titleEn, p.titleFr, locale),
    brand: p.brand,
    category: p.category ? { slug: p.category.slug, name: localized(p.category.nameEn, p.category.nameFr, locale) } : null,
    letterSizes: p.letterSizes,
    euSizes: p.euSizes,
    condition: p.condition,
    status: p.status as ShopStatus,
    pricing,
    discountPercent: pricing.onSale ? Math.round((pricing.discountAmount / pricing.originalPrice) * 100) : 0,
    isNew: isNewPiece(p, newSince),
    image: img ? { url: mediaUrl(img.keyLarge), thumbUrl: mediaUrl(img.keyThumb), width: img.width, height: img.height } : null,
  };
}

/**
 * Lists shop items. Category, size, condition and search are filtered in SQL;
 * price range, "on sale" and price sorting use the *current* price (which depends
 * on discount dates), so they're applied in memory on that subset. Fine for a
 * single seller's catalogue (hundreds to a few thousand live items).
 */
async function filteredCards(f: ShopFilters, locale: ShopLocale, now: Date): Promise<ShopCard[]> {
  const vis = await shopVisibility(now);
  const and: Prisma.ProductWhereInput[] = [vis.where];
  if (f.category) and.push({ category: { slug: f.category } });
  if (f.size.length || f.eu.length) {
    // A piece matches if any of its sizes matches (letter OR EU).
    and.push({
      OR: [
        ...(f.size.length ? [{ letterSizes: { hasSome: f.size } }] : []),
        ...(f.eu.length ? [{ euSizes: { hasSome: f.eu } }] : []),
      ],
    });
  }
  if (f.condition.length) and.push({ condition: { in: f.condition } });
  for (const word of (f.q ?? "").split(/\s+/).filter(Boolean).slice(0, 5)) {
    and.push({
      OR: [
        { titleEn: { contains: word, mode: "insensitive" } },
        { titleFr: { contains: word, mode: "insensitive" } },
        { brand: { contains: word, mode: "insensitive" } },
        { category: { nameEn: { contains: word, mode: "insensitive" } } },
        { category: { nameFr: { contains: word, mode: "insensitive" } } },
      ],
    });
  }

  const rows = await prisma.product.findMany({
    where: { AND: and },
    select: cardSelect,
    orderBy: [{ publishedAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }, { id: "desc" }],
  });

  let cards = rows.map((r) => toCard(r, locale, now, vis.newSince));
  if (f.sale) cards = cards.filter((c) => c.pricing.onSale);
  if (f.min !== undefined) cards = cards.filter((c) => c.pricing.finalPrice >= f.min!);
  if (f.max !== undefined) cards = cards.filter((c) => c.pricing.finalPrice <= f.max!);
  if (f.sort === "price_asc") cards.sort((a, b) => a.pricing.finalPrice - b.pricing.finalPrice);
  if (f.sort === "price_desc") cards.sort((a, b) => b.pricing.finalPrice - a.pricing.finalPrice);
  return cards;
}

/** One page of results (public API). */
export async function listShopProducts(f: ShopFilters, locale: ShopLocale, now = new Date()) {
  const cards = await filteredCards(f, locale, now);
  const start = (f.page - 1) * SHOP_PAGE_SIZE;
  return {
    items: cards.slice(start, start + SHOP_PAGE_SIZE),
    total: cards.length,
    page: f.page,
    pageSize: SHOP_PAGE_SIZE,
    hasMore: start + SHOP_PAGE_SIZE < cards.length,
  };
}

/** For the website: everything up to the requested page ("Show more" keeps earlier items on screen). */
export async function listShopProductsCumulative(f: ShopFilters, locale: ShopLocale, now = new Date()) {
  const cards = await filteredCards(f, locale, now);
  const end = f.page * SHOP_PAGE_SIZE;
  return { items: cards.slice(0, end), total: cards.length, hasMore: end < cards.length };
}

export async function getShopProduct(slug: string, locale: ShopLocale, now = new Date()) {
  const vis = await shopVisibility(now);
  const p = await prisma.product.findFirst({
    where: { AND: [{ slug }, vis.where] },
    include: {
      category: { select: { slug: true, nameEn: true, nameFr: true, measurementFields: true } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!p) return null;
  const pricing = computePrice(p, now);
  const fields = p.category?.measurementFields ?? [];
  const m = (p.measurements ?? {}) as Record<string, number>;
  return {
    id: p.id,
    slug: p.slug,
    title: localized(p.titleEn, p.titleFr, locale),
    description: localized(p.descriptionEn, p.descriptionFr, locale),
    brand: p.brand,
    category: p.category ? { slug: p.category.slug, name: localized(p.category.nameEn, p.category.nameFr, locale) } : null,
    letterSizes: p.letterSizes,
    euSizes: p.euSizes,
    sizeNotes: p.sizeNotes,
    // In the category's order; only fields that have a value
    measurements: fields.filter((k) => typeof m[k] === "number").map((k) => ({ key: k, cm: m[k] })),
    condition: p.condition,
    status: p.status as ShopStatus,
    pricing,
    discountPercent: pricing.onSale ? Math.round((pricing.discountAmount / pricing.originalPrice) * 100) : 0,
    discountEndsAt: pricing.onSale ? p.discountEndsAt : null,
    isNew: isNewPiece(p, vis.newSince),
    images: p.images.map((i) => ({ url: mediaUrl(i.keyLarge), thumbUrl: mediaUrl(i.keyThumb), width: i.width, height: i.height })),
  };
}

export type ShopProduct = NonNullable<Awaited<ReturnType<typeof getShopProduct>>>;

/** Active categories, in display order, with how many visible items each has. */
export async function listShopCategories(locale: ShopLocale, now = new Date()) {
  const [cats, counts] = await Promise.all([
    prisma.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }] }),
    prisma.product.groupBy({ by: ["categoryId"], where: await visibleWhere(now), _count: true }),
  ]);
  const byId = new Map(counts.map((c) => [c.categoryId, c._count]));
  return cats.map((c) => ({ slug: c.slug, name: localized(c.nameEn, c.nameFr, locale), count: byId.get(c.id) ?? 0 }));
}

/**
 * "You may also like": other available pieces, same category first, ranked by
 * how many sizes they share with this one, then newest. Topped up from other
 * categories when the category has fewer than 4.
 */
export async function similarProducts(
  product: { id: string; category: { slug: string } | null; letterSizes: string[]; euSizes: number[] },
  locale: ShopLocale,
  limit = 8,
  now = new Date(),
): Promise<ShopCard[]> {
  const vis = await shopVisibility(now);
  const base: Prisma.ProductWhereInput = { AND: [vis.where, { status: "AVAILABLE", id: { not: product.id } }] };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] = [{ publishedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }];
  const overlap = (c: CardRow) =>
    c.letterSizes.filter((s) => product.letterSizes.includes(s)).length + c.euSizes.filter((s) => product.euSizes.includes(s)).length;

  const same = product.category
    ? await prisma.product.findMany({ where: { AND: [base, { category: { slug: product.category.slug } }] }, select: cardSelect, orderBy, take: 60 })
    : [];
  // Stable sort keeps "newest first" among equal overlaps.
  const ranked = [...same].sort((a, b) => overlap(b) - overlap(a)).slice(0, limit);
  if (ranked.length < Math.min(4, limit)) {
    const others = await prisma.product.findMany({
      where: { AND: [base, { id: { notIn: ranked.map((r) => r.id) } }] },
      select: cardSelect,
      orderBy,
      take: 60,
    });
    ranked.push(...[...others].sort((a, b) => overlap(b) - overlap(a)).slice(0, limit - ranked.length));
  }
  return ranked.map((r) => toCard(r, locale, now, vis.newSince));
}
