import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSessionClaims } from "@/server/auth/session";
import { safeNextPath } from "@/lib/next-path";
import { AccountForm } from "@/components/shop/AccountForm";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "account" });
  return { title: t("registerTitle"), robots: { index: false } };
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ next?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const next = safeNextPath((await searchParams).next);
  const claims = await getSessionClaims();
  if (claims?.role === "CUSTOMER") redirect({ href: next, locale });
  const t = await getTranslations("account");
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-center font-display text-4xl">{t("registerTitle")}</h1>
      <p className="mt-2 text-center text-sm text-muted">{t("why")}</p>
      <div className="mt-8">
        <AccountForm mode="register" next={next} />
      </div>
    </div>
  );
}
