import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  const link = "text-muted hover:text-ink";
  return (
    <footer className="mt-16 border-t border-line bg-blush-50">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 text-sm sm:grid-cols-3">
        <div>
          <p className="font-display text-2xl text-ink">Nouvo Look</p>
          <p className="mt-1 text-muted">{t("tagline")}</p>
          <p className="mt-1 text-muted">{t("finalSale")}</p>
        </div>
        <nav aria-label={t("help")}>
          <p className="font-medium">{t("help")}</p>
          <ul className="mt-2 space-y-1.5">
            <li><Link className={link} href="/contact">{t("contact")}</Link></li>
            <li><Link className={link} href="/returns">{t("returns")}</Link></li>
            <li><Link className={link} href="/terms">{t("terms")}</Link></li>
            <li><Link className={link} href="/privacy">{t("privacy")}</Link></li>
          </ul>
        </nav>
        <nav aria-label={t("shop")}>
          <p className="font-medium">{t("shop")}</p>
          <ul className="mt-2 space-y-1.5">
            <li><Link className={link} href="/">{t("allItems")}</Link></li>
            <li><Link className={link} href="/wishlist">{t("wishlistLink")}</Link></li>
            <li><Link className={link} href="/cart">{t("cartLink")}</Link></li>
            <li><Link className={link} href="/account">{t("accountLink")}</Link></li>
          </ul>
        </nav>
      </div>
      <p className="mx-auto max-w-6xl px-4 pb-8 text-xs text-muted">{t("rights", { year: new Date().getFullYear() })}</p>
    </footer>
  );
}
