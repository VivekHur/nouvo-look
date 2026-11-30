import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link, redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/server/auth/session";
import { listCustomerOrders } from "@/server/services/orders";
import { formatRs } from "@/lib/money";
import { LogoutButton } from "@/components/shop/AccountForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "account" });
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user || user.role !== "CUSTOMER") redirect({ href: "/account/login", locale });
  const [orders, t, to] = await Promise.all([listCustomerOrders(user!.id), getTranslations("account"), getTranslations("order")]);
  const date = (d: Date) => d.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Indian/Mauritius" });

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl">{t("hello", { name: user!.name.split(" ")[0] })}</h1>
          <p className="text-sm text-muted">{user!.email}</p>
        </div>
        <LogoutButton label={t("logout")} />
      </div>

      <h2 className="mt-10 text-sm font-medium uppercase tracking-widest text-muted">{t("orders")}</h2>
      {orders.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("noOrders")}</p>
      ) : (
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {orders.map((o) => (
            <li key={o.number}>
              <Link href={`/orders/${o.number}`} className="flex items-center justify-between gap-3 py-4 hover:bg-blush-50">
                <div>
                  <p className="text-sm font-medium">
                    {o.displayNumber}
                    {o.unreadMessages > 0 && (
                      <span className="ml-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white">{t("unread", { count: o.unreadMessages })}</span>
                    )}
                  </p>
                  <p className="text-xs text-muted">
                    {date(o.placedAt)} · {t("itemCount", { count: o.itemCount })}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm">{formatRs(o.total, locale)}</p>
                  <p className="text-xs text-muted">{to(`status.${o.status}`)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
