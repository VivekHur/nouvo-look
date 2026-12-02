import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getSessionClaims } from "@/server/auth/session";
import { countCustomerUnread } from "@/server/services/orders";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { SearchToggle } from "./SearchToggle";
import { CartButton } from "./cart/CartDrawerProvider";
import { Mimi } from "./mimi/Mimi";
import { HeaderTrim } from "./theme/ThemeDecorations";

export async function SiteHeader() {
  const [t, claims] = await Promise.all([getTranslations("nav"), getSessionClaims()]);
  const unread = claims?.role === "CUSTOMER" ? await countCustomerUnread(claims.sub) : 0;
  const iconBtn = "relative flex h-10 w-9 sm:w-10 items-center justify-center rounded-full hover:bg-blush-50";
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-white/90 backdrop-blur">
      <div className="relative mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16">
        <div className="flex min-w-0 flex-1 items-center self-stretch">
          <Link href="/" className="shrink-0 font-display text-[1.45rem] font-medium leading-none tracking-wide sm:text-3xl">
            Nouvo Look
          </Link>
          <Mimi />
        </div>
        <div className="flex items-center">
          <SearchToggle label={t("search")} placeholder={t("searchPlaceholder")} closeLabel={t("closeSearch")} />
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
