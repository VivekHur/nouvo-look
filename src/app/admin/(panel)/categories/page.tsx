import { listCategories } from "@/server/services/categories";
import { CategoryManager } from "@/components/admin/CategoryManager";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function CategoriesPage() {
  const categories = await listCategories();
  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Categories"
        subtitle="Names in both languages, display order, and which measurements each category uses."
      />
      <CategoryManager categories={categories} />
    </div>
  );
}
