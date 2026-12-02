import { themesOverview } from "@/server/services/themes";
import { ThemesManager } from "@/components/admin/ThemesManager";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function ThemesPage() {
  const overview = await themesOverview();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Festive themes" subtitle="Banner, colours, decorations and Mimi's costume on the shop. Open the shop to see the result." />
      <ThemesManager overview={overview} />
    </div>
  );
}
