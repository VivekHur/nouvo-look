import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSessionClaims, getSessionWishlistOwner } from "@/server/auth/session";
import { wishlistCount } from "@/server/services/wishlist";
import { countCustomerUnread } from "@/server/services/orders";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SearchToggle } from "./SearchToggle";
import { HomeButton } from "./HomeButton";
import { CartButton } from "./cart/CartDrawerProvider";
import { Mimi } from "./mimi/Mimi";
import { HeaderTrim } from "./theme/ThemeDecorations";

export async function SiteHeader() {
  const [t, claims, saved] = await Promise.all([getTranslations("nav"), getSessionClaims(), getSessionWishlistOwner().then(wishlistCount)]);
  const unread = claims?.role === "CUSTOMER" ? await countCustomerUnread(claims.sub) : 0;
  const iconBtn = "relative flex h-10 w-7 min-[360px]:w-8 sm:w-10 items-center justify-center rounded-full hover:bg-blush-50";
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16">
        <div className="flex min-w-0 flex-1 items-center self-stretch">
          <Link href="/" className="shrink-0 font-display text-[1.2rem] min-[360px]:text-[1.45rem] font-medium leading-none tracking-wide sm:text-3xl">
            Nouvo Look
          </Link>
          <Mimi />
        </div>
        <div className="flex items-center">
          <HomeButton label={t("homeButton")} className={iconBtn} />
          <SearchToggle label={t("search")} placeholder={t("searchPlaceholder")} closeLabel={t("closeSearch")} />
          <Link href="/wishlist" aria-label={saved ? t("wishlistCount", { count: saved }) : t("wishlist")} className={`${iconBtn} hidden sm:flex`}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 20.5s-7.5-4.4-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.8-7.5 10.2-7.5 10.2Z" strokeLinejoin="round" />
            </svg>
            {saved > 0 && (
              <span className="absolute -right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-semibold text-white">
                {saved}
              </span>
            )}
          </Link>
          <Link href={claims?.role === "CUSTOMER" ? "/account" : "/account/login"} aria-label={unread ? t("accountUnread") : t("account")} className={iconBtn}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" strokeLinecap="round" />
            </svg>
            {unread > 0 && <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-600" />}
          </Link>
          <CartButton />
          <span className="ml-0.5 sm:ml-1">
            <LanguageSwitcher label={t("language")} />
          </span>
        </div>
      </div>
      <HeaderTrim />
    </header>
  );
}
