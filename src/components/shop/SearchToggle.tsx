"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";

/** Search icon that opens a full-width search field under the header. */
export function SearchToggle({ label, placeholder, closeLabel }: { label: string; placeholder: string; closeLabel: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(params.get("q") ?? "");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => setQ(params.get("q") ?? ""), [params]);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-9 items-center justify-center rounded-full hover:bg-blush-50 sm:w-10"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <form
          role="search"
          className="absolute inset-x-0 top-full border-b border-line bg-white px-4 py-3 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            router.push(q.trim() ? `/?q=${encodeURIComponent(q.trim())}` : "/");
          }}
        >
          <div className="mx-auto flex max-w-6xl gap-2">
            <input
              ref={input}
              type="search"
              name="q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={placeholder}
              maxLength={80}
              aria-label={label}
              className="block w-full rounded-full border border-line bg-blush-50 px-4 py-2.5 text-base outline-none focus:border-rose-600 focus:bg-white"
            />
            <button type="button" onClick={() => setOpen(false)} aria-label={closeLabel} className="px-2 text-muted hover:text-ink">
              ✕
            </button>
          </div>
        </form>
      )}
    </>
  );
}
