import { getTranslations } from "next-intl/server";
import { LEGAL, LEGAL_UPDATED, type LegalSlug } from "@/content/legal";

export async function LegalPageView({ slug, locale }: { slug: LegalSlug; locale: "en" | "fr" }) {
  const page = LEGAL[locale][slug];
  const t = await getTranslations("legal");
  const date = new Date(`${LEGAL_UPDATED}T12:00:00+04:00`).toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Indian/Mauritius",
  });
  return (
    <article className="mx-auto max-w-2xl px-4 pt-8">
      <h1 className="font-display text-4xl">{page.title}</h1>
      <p className="mt-1 text-xs text-muted">{t("updated", { date })}</p>
      <p className="mt-6 text-lg leading-relaxed">{page.intro}</p>
      {page.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{s.heading}</h2>
          {s.paragraphs.map((p, i) => (
            <p key={i} className="mt-2 leading-relaxed">
              {p}
            </p>
          ))}
        </section>
      ))}
    </article>
  );
}

export function legalMetadata(slug: LegalSlug, locale: string) {
  const page = LEGAL[locale === "fr" ? "fr" : "en"][slug];
  return { title: page.title, description: page.intro.slice(0, 160), alternates: { languages: { en: `/en/${slug}`, fr: `/fr/${slug}` } } };
}
