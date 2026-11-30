import { getTranslations } from "next-intl/server";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-16 border-t border-line bg-blush-50">
      <div className="mx-auto max-w-6xl px-4 py-10 text-sm text-muted">
        <p className="font-display text-2xl text-ink">Nouvo Look</p>
        <p className="mt-1">{t("tagline")}</p>
        <p className="mt-1">{t("finalSale")}</p>
        <p className="mt-6 text-xs">{t("rights", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
