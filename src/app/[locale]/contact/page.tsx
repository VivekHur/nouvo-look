import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSettings, publicContact } from "@/server/services/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "contact" });
  return { title: t("title"), description: t("intro"), alternates: { languages: { en: "/en/contact", fr: "/fr/contact" } } };
}

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, settings] = await Promise.all([getTranslations("contact"), getSettings()]);
  const c = publicContact(settings);
  const hasAny = c.email || c.phone || c.instagramUrl || c.facebookUrl;
  const pill = "inline-flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm hover:border-ink";

  return (
    <div className="mx-auto max-w-2xl px-4 pt-8">
      <h1 className="font-display text-4xl">{t("title")}</h1>
      <p className="mt-4 text-lg leading-relaxed">{t("intro")}</p>

      {hasAny ? (
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {c.email && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <dt className="text-sm text-muted">{t("email")}</dt>
              <dd>
                <a className="font-medium underline underline-offset-2" href={`mailto:${c.email}`}>{c.email}</a>
              </dd>
            </div>
          )}
          {c.phone && (
            <div className="flex flex-wrap items-center justify-between gap-3 py-4">
              <dt className="text-sm text-muted">{t("phone")}</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <span className="mr-1 font-medium">{c.phone}</span>
                {c.phoneHref && <a className={pill} href={c.phoneHref}>{t("call")}</a>}
                {c.whatsappUrl && <a className={pill} href={c.whatsappUrl} target="_blank" rel="noopener noreferrer">{t("whatsapp")}</a>}
              </dd>
            </div>
          )}
          {(c.instagramUrl || c.facebookUrl) && (
            <div className="flex flex-wrap items-center gap-2 py-4">
              {c.instagramUrl && <a className={pill} href={c.instagramUrl} target="_blank" rel="noopener noreferrer">{t("instagram")}</a>}
              {c.facebookUrl && <a className={pill} href={c.facebookUrl} target="_blank" rel="noopener noreferrer">{t("facebook")}</a>}
            </div>
          )}
        </dl>
      ) : (
        <p className="mt-8 rounded-2xl bg-blush-50 px-4 py-3 text-sm">{t("none")}</p>
      )}

      <p className="mt-8 rounded-2xl bg-blush-50 px-4 py-3 text-sm">{t("orderHint")}</p>
    </div>
  );
}
