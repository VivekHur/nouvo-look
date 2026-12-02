import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ResetPasswordForm } from "@/components/shop/PasswordResetForms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "account" });
  return { title: t("resetTitle"), robots: { index: false }, referrer: "no-referrer" };
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ token?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { token } = await searchParams;
  const t = await getTranslations("account");
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-center font-display text-4xl">{t("resetTitle")}</h1>
      
      <div className="mt-8"><ResetPasswordForm token={token ?? ""} /></div>
    </div>
  );
}
