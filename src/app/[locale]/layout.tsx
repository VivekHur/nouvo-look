import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { SiteHeader } from "@/components/shop/SiteHeader";
import { SiteFooter } from "@/components/shop/SiteFooter";
import { CartDrawerProvider } from "@/components/shop/cart/CartDrawerProvider";
import { getSessionCartOwner } from "@/server/auth/session";
import { cartCount } from "@/server/services/cart";
import { fontVars } from "../fonts";
import "../globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(process.env.APP_URL || "http://localhost:3001"),
    title: { default: t("title"), template: "%s · Nouvo Look" },
    description: t("description"),
    alternates: { languages: { en: "/en", fr: "/fr" } },
    openGraph: { siteName: "Nouvo Look", locale: locale === "fr" ? "fr_MU" : "en_MU", type: "website" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

// Root layout for customer pages (/en/..., /fr/...).
export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const count = await cartCount(await getSessionCartOwner());

  return (
    <html lang={locale} className={fontVars}>
      <body className="font-sans antialiased">
        <NextIntlClientProvider>
          <CartDrawerProvider count={count}>
            <SiteHeader />
            <main className="flex-1">{children}</main>
            <SiteFooter />
          </CartDrawerProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
