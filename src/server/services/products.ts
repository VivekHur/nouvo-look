import type { z } from "zod";
import { Prisma, type Product, type ProductImage } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { deleteStoredPhoto, storeProductPhoto } from "@/server/images";
import { mediaUrl } from "@/server/storage";
import { uniqueSlug } from "@/server/slug";
import { computePrice, discountProblems } from "@/lib/pricing";
import { cleanMeasurements } from "@/lib/measurements";
import type { ProductInput, ProductListQuery, ProductPatch } from "@/server/schemas/admin";

export const MAX_PHOTOS_PER_PRODUCT = 12;

const adminInclude = {
  images: { orderBy: { sortOrder: "asc" } },
  category: { select: { id: true, nameEn: true, measurementFields: true } },
  batch: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type AdminProductRow = Prisma.ProductGetPayload<{ include: typeof adminInclude }>;

export function imageDto(img: ProductImage) {
  return { id: img.id, url: mediaUrl(img.keyLarge), thumbUrl: mediaUrl(img.keyThumb), width: img.width, height: img.height };
}

/** What's missing before a product can go on sale (empty = ready). */
export function publishProblems(p: Product & { images: unknown[] }): string[] {
  const problems: string[] = [];
  if (!p.titleEn.trim()) problems.push("Add an English title");
  if (!p.descriptionEn.trim()) problems.push("Add an English description");
  if (!p.categoryId) problems.push("Choose a category");
  if (!p.condition) problems.push("Choose the condition");
  if (p.price < 1) problems.push("Set a price");
  if (p.letterSizes.length === 0 && p.euSizes.length === 0) problems.push("Choose a letter size or an EU size");
  if (p.images.length === 0) problems.push("Add at least one photo");
  problems.push(...discountProblems(p));
  return problems;
}

export function adminProductDto(p: AdminProductRow, now = new Date()) {
  const { images, ...rest } = p;
  return {
    ...rest,
    images: images.map(imageDto),
    pricing: computePrice(p, now),
    publishProblems: publishProblems(p),
  };
}

export async function listAdminProducts(q: z.infer<typeof ProductListQuery>) {
  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    ...(q.status ? { status: q.status } : {}),
    ...(q.categoryId ? { categoryId: q.categoryId } : {}),
    ...(q.batchId ? { batchId: q.batchId } : {}),
    ...(q.q
      ? {
          OR: [
            { titleEn: { contains: q.q, mode: "insensitive" } },
            { titleFr: { contains: q.q, mode: "insensitive" } },
            { brand: { contains: q.q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      include: adminInclude,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  const now = new Date();
  return { items: rows.map((r) => adminProductDto(r, now)), total, page: q.page, pageSize: q.pageSize };
}

export async function countProductsByStatus() {
  const rows = await prisma.product.groupBy({ by: ["status"], where: { deletedAt: null }, _count: true });
  return Object.fromEntries(rows.map((r) => [r.status, r._count])) as Partial<Record<Product["status"], number>>;
}

async function loadRow(id: string, db: Prisma.TransactionClient = prisma) {
  const row = await db.product.findFirst({ where: { id, deletedAt: null }, include: adminInclude });
  if (!row) throw new ApiError(404, "NOT_FOUND", "Product not found");
  return row;
}

export async function getAdminProduct(id: string) {
  const row = await loadRow(id);
  const activeOrderItem =
    row.status === "RESERVED"
      ? await prisma.orderItem.findFirst({
          where: { productId: id, state: "ACTIVE" },
          select: { order: { select: { id: true, number: true, customerName: true } } },
        })
      : null;
  return { ...adminProductDto(row), reservedBy: activeOrderItem?.order ?? null };
}

async function measurementFieldsFor(categoryId: string | null) {
  if (!categoryId) return [];
  const cat = await prisma.category.findUnique({ where: { id: categoryId }, select: { measurementFields: true } });
  if (!cat) throw new ApiError(422, "VALIDATION_ERROR", "That category doesn't exist");
  return cat.measurementFields;
}

async function assertBatchExists(batchId: string | null) {
  if (batchId && !(await prisma.batch.findUnique({ where: { id: batchId }, select: { id: true } }))) {
    throw new ApiError(422, "VALIDATION_ERROR", "That batch doesn't exist");
  }
}

function assertDiscountValid(p: Parameters<typeof discountProblems>[0]) {
  const problems = discountProblems(p);
  if (problems.length) {
    throw new ApiError(422, "VALIDATION_ERROR", problems[0], problems.map((message) => ({ path: "discount", message })));
  }
}

/** New products start as drafts. */
export async function createProduct(input: z.infer<typeof ProductInput>) {
  const fields = await measurementFieldsFor(input.categoryId);
  await assertBatchExists(input.batchId);
  assertDiscountValid(input);
  const product = await prisma.product.create({
    data: {
      ...input,
      measurements: cleanMeasurements(input.measurements, fields),
      slug: uniqueSlug(input.titleEn),
      status: "DRAFT",
    },
  });
  return getAdminProduct(product.id);
}

export async function updateProduct(id: string, patch: z.infer<typeof ProductPatch>) {
  const existing = await loadRow(id);
  const merged = { ...existing, ...patch };

  const fields = await measurementFieldsFor(merged.categoryId);
  if (patch.batchId !== undefined) await assertBatchExists(patch.batchId);
  assertDiscountValid(merged);

  const data: Prisma.ProductUncheckedUpdateInput = {
    ...patch,
    measurements: cleanMeasurements((merged.measurements ?? {}) as Record<string, unknown>, fields),
  };
  // Keep the slug in step with the title until the item is first published.
  if (patch.titleEn !== undefined && patch.titleEn !== existing.titleEn && !existing.publishedAt) {
    data.slug = uniqueSlug(patch.titleEn);
  }
  if (existing.status === "AVAILABLE") {
    const problems = publishProblems({ ...merged, images: existing.images } as Product & { images: unknown[] });
    if (problems.length) {
      throw new ApiError(422, "VALIDATION_ERROR", `This item is on sale, so it must stay complete: ${problems[0]}`, problems);
    }
  }
  await prisma.product.update({ where: { id }, data });
  return getAdminProduct(id);
}

/** Soft delete (history keeps its own snapshot). Reserved items must be released first. */
export async function deleteProduct(id: string) {
  const existing = await loadRow(id);
  if (existing.status === "RESERVED") {
    throw new ApiError(409, "CONFLICT", "This item is reserved in an order. Release it or cancel the order first.");
  }
  await prisma.$transaction([
    prisma.cartItem.deleteMany({ where: { productId: id } }),
    prisma.product.update({ where: { id }, data: { deletedAt: new Date() } }),
  ]);
}

// ------------------------------------------------------------------ Photos

export async function addProductPhoto(productId: string, file: Buffer) {
  const product = await loadRow(productId);
  if (product.images.length >= MAX_PHOTOS_PER_PRODUCT) {
    throw new ApiError(422, "VALIDATION_ERROR", `A product can have at most ${MAX_PHOTOS_PER_PRODUCT} photos`);
  }
  const stored = await storeProductPhoto(productId, file);
  try {
    const last = product.images.at(-1);
    const img = await prisma.productImage.create({
      data: { productId, ...stored, sortOrder: (last?.sortOrder ?? -1) + 1 },
    });
    return imageDto(img);
  } catch (e) {
    await deleteStoredPhoto(stored);
    throw e;
  }
}

export async function deleteProductPhoto(productId: string, imageId: string) {
  const product = await loadRow(productId);
  const img = product.images.find((i) => i.id === imageId);
  if (!img) throw new ApiError(404, "NOT_FOUND", "Photo not found");
  if (product.images.length === 1 && product.status === "AVAILABLE") {
    throw new ApiError(422, "VALIDATION_ERROR", "Items on sale need at least one photo. Add another photo first.");
  }
  await prisma.productImage.delete({ where: { id: imageId } });
  await deleteStoredPhoto(img);
}

/** Sets the photo order; the first photo is the main one. */
export async function reorderProductPhotos(productId: string, imageIds: string[]) {
  const product = await loadRow(productId);
  const current = new Set(product.images.map((i) => i.id));
  if (imageIds.length !== current.size || !imageIds.every((id) => current.has(id))) {
    throw new ApiError(422, "VALIDATION_ERROR", "The photo list doesn't match this product's photos");
  }
  await prisma.$transaction(
    imageIds.map((id, sortOrder) => prisma.productImage.update({ where: { id }, data: { sortOrder } })),
  );
  return (await loadRow(productId)).images.map(imageDto);
}
