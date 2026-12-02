import { setRequestLocale } from "next-intl/server";
import { LegalPageView, legalMetadata } from "@/components/shop/LegalPageView";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return legalMetadata("privacy", (await params).locale);
}

export default async function Page({ params }: { params: Promise<{ locale: "en" | "fr" }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <LegalPageView slug="privacy" locale={locale} />;
}
