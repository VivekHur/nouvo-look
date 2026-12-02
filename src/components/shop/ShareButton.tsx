"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

/**
 * Share a piece: the phone's share sheet where available, otherwise a small
 * menu with WhatsApp and "Copy link".
 */
export function ShareButton({ url, text }: { url: string; text: string }) {
  const t = useTranslations("product");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function share() {
    const full = new URL(url, window.location.origin).toString();
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: text, text, url: full });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    setOpen((o) => !o);
  }

  async function copy() {
    const full = new URL(url, window.location.origin).toString();
    try {
      await navigator.clipboard.writeText(full);
    } catch {
      window.prompt(t("copyLink"), full);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  const full = typeof window === "undefined" ? url : new URL(url, window.location.origin).toString();
  const item = "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-blush-50";

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={share}
        aria-expanded={open}
        aria-label={t("share")}
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-ink/20 transition hover:border-ink active:scale-90 motion-reduce:transition-none"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M12 15V4m0 0L8 8m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <div className="absolute right-0 top-14 z-20 w-56 rounded-xl border border-line bg-white p-1.5 shadow-lg">
          <a className={item} href={`https://wa.me/?text=${encodeURIComponent(`${text} ${full}`)}`} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="#25a244" aria-hidden="true">
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
            </svg>
            {t("shareWhatsApp")}
          </a>
          <button type="button" className={item} onClick={copy}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="8" y="8" width="12" height="12" rx="2" />
              <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
            </svg>
            <span aria-live="polite">{copied ? t("copied") : t("copyLink")}</span>
          </button>
        </div>
      )}
    </div>
  );
}
