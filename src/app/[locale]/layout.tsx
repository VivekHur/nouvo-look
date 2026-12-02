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
import { activeTheme } from "@/server/services/themes";
import { ThemeSlugProvider } from "@/components/shop/theme/ThemeContext";
import { ThemeBanner } from "@/components/shop/theme/ThemeBanner";
import { ThemeDecorations } from "@/components/shop/theme/ThemeDecorations";
import { Mimi3DCorner } from "@/components/shop/mimi/Mimi3DCorner";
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
  const [count, theme] = await Promise.all([getSessionCartOwner().then(cartCount), activeTheme(locale)]);

  return (
    <html lang={locale} className={fontVars} data-theme={theme?.slug}>
      <body className="font-sans antialiased">
        <NextIntlClientProvider>
          <ThemeSlugProvider slug={theme?.slug ?? null}>
            <CartDrawerProvider count={count}>
              {theme && <ThemeBanner theme={theme} />}
              <SiteHeader />
              <main className="flex-1">{children}</main>
              <SiteFooter />
            </CartDrawerProvider>
            <ThemeDecorations />
            <Mimi3DCorner />
          </ThemeSlugProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
