"use client";

import { Link, usePathname } from "@/i18n/navigation";

/** House icon in the header. The logo also links home; testers didn't spot that. */
export function HomeButton({ label, className }: { label: string; className: string }) {
  const onHome = usePathname() === "/";
  return (
    <Link href="/" aria-label={label} aria-current={onHome ? "page" : undefined} className={`${className} ${onHome ? "text-rose-600" : ""}`}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M3.5 10.5 12 4l8.5 6.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.5 9v10.5h4.5v-5.5h4v5.5h4.5V9" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
