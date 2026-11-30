import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { slugify } from "@/server/slug";
import type { z } from "zod";
import type { CategoryInput, CategoryPatch } from "@/server/schemas/admin";

export async function listCategories() {
  const cats = await prisma.category.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }],
    include: { _count: { select: { products: { where: { deletedAt: null } } } } },
  });
  return cats.map(({ _count, ...c }) => ({ ...c, productCount: _count.products }));
}

async function uniqueCategorySlug(nameEn: string, excludeId?: string) {
  const base = slugify(nameEn) || "category";
  for (let i = 0; ; i++) {
    const slug = i ? `${base}-${i + 1}` : base;
    const clash = await prisma.category.findFirst({ where: { slug, NOT: excludeId ? { id: excludeId } : undefined } });
    if (!clash) return slug;
  }
}

export async function createCategory(input: z.infer<typeof CategoryInput>) {
  return prisma.category.create({ data: { ...input, slug: await uniqueCategorySlug(input.nameEn) } });
}

export async function updateCategory(id: string, patch: z.infer<typeof CategoryPatch>) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, "NOT_FOUND", "Category not found");
  const slug =
    patch.nameEn && patch.nameEn !== existing.nameEn ? await uniqueCategorySlug(patch.nameEn, id) : undefined;
  return prisma.category.update({ where: { id }, data: { ...patch, ...(slug ? { slug } : {}) } });
}

/** Only categories without (non-deleted) products can be deleted; otherwise deactivate them. */
export async function deleteCategory(id: string) {
  const count = await prisma.product.count({ where: { categoryId: id, deletedAt: null } });
  if (count > 0) {
    throw new ApiError(
      409,
      "CONFLICT",
      `This category still has ${count} product${count === 1 ? "" : "s"}. Move them to another category first, or untick “Active” to hide the category.`,
    );
  }
  await prisma.category.delete({ where: { id } }).catch(() => {
    throw new ApiError(404, "NOT_FOUND", "Category not found");
  });
}
