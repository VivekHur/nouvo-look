import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ForgotPasswordForm } from "@/components/shop/PasswordResetForms";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "account" });
  return { title: t("forgotTitle"), robots: { index: false }, referrer: "no-referrer" };
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("account");
  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <h1 className="text-center font-display text-4xl">{t("forgotTitle")}</h1>
      <p className="mt-2 text-center text-sm text-muted">{t("forgotText")}</p>
      <div className="mt-8"><ForgotPasswordForm /></div>
    </div>
  );
}
