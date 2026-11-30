import { getSettings, settingsDto } from "@/server/services/settings";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { PageHeader } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = settingsDto(await getSettings());
  return (
    <div className="max-w-3xl">
      <PageHeader title="Settings" />
      <SettingsForm settings={settings} />
    </div>
  );
}
