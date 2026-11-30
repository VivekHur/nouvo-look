import { Prisma } from "@/generated/prisma/client";
import { randomId } from "@/server/images";
import { storage } from "@/server/storage";
import type { PriceResult } from "@/lib/pricing";

export const snapshotInclude = {
  images: { orderBy: { sortOrder: "asc" }, take: 1 },
  category: { select: { id: true, nameEn: true } },
  batch: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type SnapshotSource = Prisma.ProductGetPayload<{ include: typeof snapshotInclude }>;

/**
 * Copies the main photo to snapshots/ so sales history keeps its photo even
 * if the product (and its photos) are later changed or deleted.
 */
export async function copySnapshotPhoto(p: SnapshotSource): Promise<string | null> {
  const main = p.images[0];
  if (!main) return null;
  const key = `snapshots/${p.id}-${randomId()}.webp`;
  await storage().copy(main.keyThumb, key);
  return key;
}

/** Order-item fields frozen at the time of sale/order. */
export function snapshotFields(p: SnapshotSource, price: Pick<PriceResult, "originalPrice" | "discountAmount" | "finalPrice">, imageKey: string | null) {
  return {
    productId: p.id,
    titleEn: p.titleEn,
    titleFr: p.titleFr,
    categoryId: p.category?.id ?? null,
    categoryName: p.category?.nameEn ?? "",
    batchId: p.batch?.id ?? null,
    batchName: p.batch?.name ?? null,
    brand: p.brand,
    letterSizes: p.letterSizes,
    euSizes: p.euSizes,
    sizeNotes: p.sizeNotes,
    measurements: p.measurements ?? {},
    condition: p.condition!,
    imageKey,
    originalPrice: price.originalPrice,
    discountAmount: price.discountAmount,
    finalPrice: price.finalPrice,
  } satisfies Omit<Prisma.OrderItemUncheckedCreateInput, "orderId">;
}
