import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SearchToggle } from "./SearchToggle";

export async function SiteHeader() {
  const t = await getTranslations("nav");
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16">
        <Link href="/" className="font-display text-[1.7rem] font-medium leading-none tracking-wide sm:text-3xl">
          Nouvo Look
        </Link>
        <div className="flex items-center gap-1">
          <SearchToggle label={t("search")} placeholder={t("searchPlaceholder")} closeLabel={t("closeSearch")} />
          <LanguageSwitcher label={t("language")} />
        </div>
      </div>
    </header>
  );
}
