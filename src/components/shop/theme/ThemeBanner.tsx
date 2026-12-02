import { Link } from "@/i18n/navigation";
import { THEMES, type ActiveTheme } from "@/lib/themes";

/** Animated festive strip above the header, with the admin's message (and link). */
export function ThemeBanner({ theme }: { theme: ActiveTheme }) {
  if (!theme.banner) return null;
  const { text, url } = theme.banner;
  const emoji = THEMES[theme.key].emoji;
  const content = (
    <span className="relative z-[1] mx-auto flex max-w-6xl items-center justify-center gap-2.5 px-4 text-center text-xs font-medium sm:text-sm">
      <span aria-hidden="true" className="nl-banner-bob shrink-0">
        {emoji}
      </span>
      <span className="line-clamp-2">
        {text}
        {url && <span aria-hidden="true"> →</span>}
      </span>
      <span aria-hidden="true" className="nl-banner-bob shrink-0 [animation-delay:.7s]">
        {emoji}
      </span>
    </span>
  );
  const cls = "nl-banner relative block overflow-hidden py-2 text-white";
  if (!url) return <div className={cls}>{content}</div>;
  // Pages on this site go through the locale-aware Link ("/sale" → "/en/sale").
  if (url.startsWith("/")) {
    const path = url.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
    return (
      <Link href={path} className={`${cls} hover:underline`}>
        {content}
      </Link>
    );
  }
  return (
    <a href={url} rel="noopener" className={`${cls} hover:underline`}>
      {content}
    </a>
  );
}
