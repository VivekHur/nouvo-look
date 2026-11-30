import { prisma } from "@/server/db";
import { listCategories } from "@/server/services/categories";
import { batchDefaults, getBatch } from "@/server/services/batches";
import { ProductForm, type ProductFormValues } from "@/components/admin/ProductForm";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const EMPTY: ProductFormValues = {
  titleEn: "",
  titleFr: null,
  descriptionEn: "",
  descriptionFr: null,
  categoryId: null,
  batchId: null,
  brand: null,
  letterSizes: [],
  euSizes: [],
  sizeNotes: null,
  measurements: {},
  condition: null,
  price: 0,
  discountType: "NONE",
  discountValue: null,
  discountStartsAt: null,
  discountEndsAt: null,
};

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ batchId?: string }> }) {
  const { batchId } = await searchParams;
  const [categories, batches, batch] = await Promise.all([
    listCategories(),
    prisma.batch.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } }),
    batchId ? getBatch(batchId).catch(() => null) : null,
  ]);
  const initial = batch ? { ...EMPTY, ...batchDefaults(batch) } : EMPTY;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="New product"
        subtitle={batch ? `Pre-filled with the defaults of “${batch.name}”.` : "Add photos and details, then save."}
      />
      <ProductForm mode="create" initial={initial} categories={categories} batches={batches} />
    </div>
  );
}
