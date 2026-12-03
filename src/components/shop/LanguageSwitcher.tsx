"use client";

import { useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

/** EN | FR toggle that keeps the current page and filters. */
export function LanguageSwitcher({ label }: { label: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams().toString();

  return (
    <div role="group" aria-label={label} className="flex rounded-full border border-line p-0.5 text-xs font-medium">
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === locale}
          onClick={() => l !== locale && router.replace(`${pathname}${search ? `?${search}` : ""}`, { locale: l, scroll: false })}
          className={`rounded-full px-2 py-1 uppercase sm:px-2.5 transition ${l === locale ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
