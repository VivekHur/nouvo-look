import type { z } from "zod";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { deleteStoredPhoto, storeProductPhoto } from "@/server/images";
import { uniqueSlug } from "@/server/slug";
import { getAdminProduct } from "./products";
import type { BatchInput } from "@/server/schemas/admin";

export async function listBatches() {
  const batches = await prisma.batch.findMany({ orderBy: { createdAt: "desc" } });
  const counts = await prisma.product.groupBy({
    by: ["batchId", "status"],
    where: { deletedAt: null, batchId: { in: batches.map((b) => b.id) } },
    _count: true,
  });
  return batches.map((b) => {
    const mine = counts.filter((c) => c.batchId === b.id);
    return {
      ...b,
      counts: Object.fromEntries(mine.map((c) => [c.status, c._count])) as Record<string, number>,
      total: mine.reduce((s, c) => s + c._count, 0),
    };
  });
}

export async function getBatch(id: string) {
  const batch = await prisma.batch.findUnique({ where: { id }, include: { defaultCategory: { select: { id: true, nameEn: true } } } });
  if (!batch) throw new ApiError(404, "NOT_FOUND", "Batch not found");
  return batch;
}

async function assertCategory(id: string | null) {
  if (id && !(await prisma.category.findUnique({ where: { id }, select: { id: true } }))) {
    throw new ApiError(422, "VALIDATION_ERROR", "That category doesn't exist");
  }
}

export async function createBatch(input: z.infer<typeof BatchInput>) {
  await assertCategory(input.defaultCategoryId);
  return prisma.batch.create({ data: input });
}

/** Changing defaults only affects items created afterwards. */
export async function updateBatch(id: string, input: z.infer<typeof BatchInput>) {
  await getBatch(id);
  await assertCategory(input.defaultCategoryId);
  return prisma.batch.update({ where: { id }, data: input });
}

/** Deleting a batch keeps its products (they just no longer belong to a batch). */
export async function deleteBatch(id: string) {
  await getBatch(id);
  await prisma.batch.delete({ where: { id } });
}

/** Bulk upload: one photo → one draft product pre-filled with the batch defaults. */
export async function createDraftFromPhoto(batchId: string, file: Buffer) {
  const b = await getBatch(batchId);
  const draft = await prisma.product.create({
    data: {
      slug: uniqueSlug("item"),
      status: "DRAFT",
      batchId: b.id,
      categoryId: b.defaultCategoryId,
      letterSizes: b.defaultLetterSizes,
      euSizes: b.defaultEuSizes,
      price: b.defaultPrice ?? 0,
      discountType: b.defaultDiscountType ?? "NONE",
      discountValue: b.defaultDiscountType && b.defaultDiscountType !== "NONE" ? b.defaultDiscountValue : null,
      discountStartsAt: b.defaultDiscountStartsAt,
      discountEndsAt: b.defaultDiscountEndsAt,
    },
  });
  let stored;
  try {
    stored = await storeProductPhoto(draft.id, file);
    await prisma.productImage.create({ data: { productId: draft.id, ...stored, sortOrder: 0 } });
  } catch (e) {
    if (stored) await deleteStoredPhoto(stored);
    await prisma.product.delete({ where: { id: draft.id } });
    throw e;
  }
  return getAdminProduct(draft.id);
}

/** Batch defaults for pre-filling the "new product" form. */
export function batchDefaults(b: Awaited<ReturnType<typeof getBatch>>) {
  return {
    batchId: b.id,
    categoryId: b.defaultCategoryId,
    letterSizes: b.defaultLetterSizes,
    euSizes: b.defaultEuSizes,
    price: b.defaultPrice ?? 0,
    discountType: b.defaultDiscountType ?? "NONE",
    discountValue: b.defaultDiscountValue,
    discountStartsAt: b.defaultDiscountStartsAt,
    discountEndsAt: b.defaultDiscountEndsAt,
  };
}
