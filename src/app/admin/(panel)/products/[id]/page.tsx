import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { getAdminProduct } from "@/server/services/products";
import { listCategories } from "@/server/services/categories";
import { ProductForm } from "@/components/admin/ProductForm";
import { PhotoManager } from "@/components/admin/PhotoManager";
import { ProductActions } from "@/components/admin/ProductActions";
import { Notice, PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const NOTICES: Record<string, string> = {
  created: "Saved as a draft.",
  published: "Saved and put on sale.",
  "created-not-published": "Saved as a draft. It can't go on sale yet, see the list below.",
  "photos-failed": "Saved as a draft, but some photos failed to upload. Try adding them again below.",
};

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string }>;
}) {
  const { id } = await params;
  const { notice } = await searchParams;
  const product = await getAdminProduct(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const [categories, batches] = await Promise.all([
    listCategories(),
    prisma.batch.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } }),
  ]);

  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href={product.batch ? `/admin/batches/${product.batch.id}` : "/admin/products"} className="text-muted hover:text-ink">
          ← {product.batch ? product.batch.name : "Products"}
        </Link>
      </p>
      <PageHeader title={product.titleEn || "Untitled product"} />
      {notice && NOTICES[notice] && (
        <div className="mb-4">
          <Notice>{NOTICES[notice]}</Notice>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="order-2 space-y-4 lg:order-1">
          <PhotoManager productId={product.id} images={product.images} />
          <ProductForm
            key={product.updatedAt.toISOString()}
            mode="edit"
            productId={product.id}
            initial={{ ...product, measurements: product.measurements as Record<string, number> }}
            categories={categories}
            batches={batches}
          />
        </div>
        <div className="order-1 lg:order-2">
          <div className="lg:sticky lg:top-4">
            <ProductActions
              productId={product.id}
              slug={product.slug}
              status={product.status}
              finalPrice={product.pricing.finalPrice}
              publishProblems={product.publishProblems}
              reservedBy={product.reservedBy}
              soldAt={product.soldAt}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
