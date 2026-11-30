import { listCategories } from "@/server/services/categories";
import { BatchForm } from "@/components/admin/BatchForm";
import { Card, PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function NewBatchPage() {
  const categories = await listCategories();
  return (
    <div className="max-w-3xl">
      <PageHeader title="New batch" subtitle="After creating it you can bulk upload photos." />
      <Card>
        <BatchForm categories={categories} />
      </Card>
    </div>
  );
}
