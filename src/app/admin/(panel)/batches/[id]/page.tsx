import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError } from "@/server/http/errors";
import { getBatch } from "@/server/services/batches";
import { listAdminProducts } from "@/server/services/products";
import { listCategories } from "@/server/services/categories";
import { BatchHeader } from "@/components/admin/BatchHeader";
import { BulkUploader } from "@/components/admin/BulkUploader";
import { BatchItemsGrid } from "@/components/admin/BatchItemsGrid";
import { PageHeader } from "@/components/admin/ui";
import { formatSizes } from "@/lib/sizes";
import { formatRs } from "@/lib/money";
import { toMuDay, toMuEndDay } from "@/lib/dates";

export const dynamic = "force-dynamic";

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const batch = await getBatch(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const [products, categories] = await Promise.all([
    listAdminProducts({ batchId: id, page: 1, pageSize: 100 }),
    listCategories(),
  ]);

  const summary: string[] = [];
  if (batch.defaultCategory) summary.push(batch.defaultCategory.nameEn);
  if (batch.defaultLetterSizes.length) summary.push(`Size ${formatSizes(batch.defaultLetterSizes)}`);
  if (batch.defaultEuSizes.length) summary.push(`EU ${formatSizes(batch.defaultEuSizes)}`);
  if (batch.defaultPrice) summary.push(formatRs(batch.defaultPrice));
  if (batch.defaultDiscountType && batch.defaultDiscountValue) {
    let d = batch.defaultDiscountType === "PERCENT" ? `${batch.defaultDiscountValue}% off` : `Sale price ${formatRs(batch.defaultDiscountValue)}`;
    if (batch.defaultDiscountStartsAt) d += ` from ${toMuDay(batch.defaultDiscountStartsAt)}`;
    if (batch.defaultDiscountEndsAt) d += ` until ${toMuEndDay(batch.defaultDiscountEndsAt)}`;
    summary.push(d);
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm">
          <Link href="/admin/batches" className="text-muted hover:text-ink">
            ← Batches
          </Link>
        </p>
        <PageHeader title={batch.name} />
      </div>
      <BatchHeader batch={batch} summary={summary} categories={categories} />
      <BulkUploader batchId={batch.id} />
      <BatchItemsGrid
        items={products.items.map((p) => ({
          id: p.id,
          titleEn: p.titleEn,
          price: p.price,
          condition: p.condition,
          status: p.status,
          thumbUrl: p.images[0]?.thumbUrl ?? null,
          pricing: p.pricing,
          publishProblems: p.publishProblems,
        }))}
      />
      {products.total > products.items.length && (
        <p className="text-sm text-muted">
          Showing the newest {products.items.length} of {products.total}.{" "}
          <Link className="underline" href={`/admin/products?batchId=${batch.id}`}>
            See all
          </Link>
        </p>
      )}
    </div>
  );
}
