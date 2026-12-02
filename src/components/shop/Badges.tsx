import { getTranslations } from "next-intl/server";

export async function StatusBadges({ status, discountPercent, isNew = false }: { status: string; discountPercent: number; isNew?: boolean }) {
  const t = await getTranslations("badge");
  return (
    <div className="flex flex-wrap gap-1">
      {status === "SOLD" && <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white">{t("sold")}</span>}
      {status === "RESERVED" && (
        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-ink shadow-sm">{t("reserved")}</span>
      )}
      {status === "AVAILABLE" && isNew && (
        <span className="rounded-full bg-ink px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-white">{t("new")}</span>
      )}
      {status === "AVAILABLE" && discountPercent > 0 && (
        <span className="rounded-full bg-rose-600 px-2.5 py-1 text-[11px] font-medium text-white">{t("sale", { percent: discountPercent })}</span>
      )}
    </div>
  );
}
