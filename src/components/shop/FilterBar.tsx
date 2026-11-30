"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { shopSearch, type ShopParams } from "@/lib/shop-url";
import { EU_SIZES, LETTER_SIZES } from "@/lib/sizes";

const CONDITIONS = ["NEW_WITH_TAGS", "LIKE_NEW", "GOOD", "FAIR"] as const;

type Filters = Required<Pick<ShopParams, "size" | "eu" | "condition">> &
  Pick<ShopParams, "min" | "max" | "category" | "q"> & { sale: boolean; sort: string };

/** "Filters" button (opens a drawer) + sort menu. All state lives in the URL. */
export function FilterBar({ filters, activeCount }: { filters: Filters; activeCount: number }) {
  const t = useTranslations("shop");
  const tc = useTranslations("condition");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(filters);

  useEffect(() => setDraft(filters), [filters]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (f: Filters) => router.push(`/${shopSearch(f)}`, { scroll: false });
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const num = (s: string) => (s.trim() === "" || Number.isNaN(Number(s)) ? undefined : Math.max(0, Math.round(Number(s))));

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`flex items-center gap-1.5 rounded-full border px-4 py-2 text-sm ${activeCount ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 6h16M7 12h10M10 18h4" strokeLinecap="round" />
          </svg>
          {activeCount ? t("filtersActive", { count: activeCount }) : t("filters")}
        </button>
        <label className="relative">
          <span className="sr-only">{t("sort")}</span>
          <select
            value={filters.sort}
            onChange={(e) => go({ ...filters, sort: e.target.value })}
            className="appearance-none rounded-full border border-line bg-white py-2 pl-4 pr-9 text-sm outline-none hover:border-ink focus:border-ink"
          >
            <option value="newest">{t("sortNewest")}</option>
            <option value="price_asc">{t("sortPriceAsc")}</option>
            <option value="price_desc">{t("sortPriceDesc")}</option>
          </select>
          <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </label>
      </div>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={t("filters")}>
          <div className="absolute inset-0 bg-black/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-3xl bg-white sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-96 sm:rounded-none">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-2xl">{t("filters")}</h2>
              <button type="button" onClick={() => setOpen(false)} aria-label={t("close")} className="h-9 w-9 rounded-full hover:bg-blush-50">
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              <Group title={t("letterSize")}>
                {LETTER_SIZES.map((s) => (
                  <Chip key={s} active={draft.size.includes(s)} onClick={() => setDraft({ ...draft, size: toggle(draft.size, s) })}>
                    {s}
                  </Chip>
                ))}
              </Group>
              <Group title={t("euSize")}>
                {EU_SIZES.map((s) => (
                  <Chip key={s} active={draft.eu.includes(s)} onClick={() => setDraft({ ...draft, eu: toggle(draft.eu, s) })}>
                    {s}
                  </Chip>
                ))}
              </Group>
              <div>
                <p className="mb-2 text-sm font-medium">{t("price")}</p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder={t("min")}
                    aria-label={`${t("price")} ${t("min")}`}
                    value={draft.min ?? ""}
                    onChange={(e) => setDraft({ ...draft, min: num(e.target.value) })}
                    className="w-full rounded-xl border border-line px-3 py-2.5 text-base outline-none focus:border-ink"
                  />
                  <span className="text-muted">–</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    placeholder={t("max")}
                    aria-label={`${t("price")} ${t("max")}`}
                    value={draft.max ?? ""}
                    onChange={(e) => setDraft({ ...draft, max: num(e.target.value) })}
                    className="w-full rounded-xl border border-line px-3 py-2.5 text-base outline-none focus:border-ink"
                  />
                </div>
              </div>
              <Group title={t("condition")}>
                {CONDITIONS.map((c) => (
                  <Chip key={c} active={draft.condition.includes(c)} onClick={() => setDraft({ ...draft, condition: toggle(draft.condition, c) })}>
                    {tc(c)}
                  </Chip>
                ))}
              </Group>
              <label className="flex items-center justify-between gap-3 rounded-xl bg-blush-50 px-4 py-3 text-sm">
                {t("onSale")}
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-rose-600"
                  checked={draft.sale}
                  onChange={(e) => setDraft({ ...draft, sale: e.target.checked })}
                />
              </label>
            </div>

            <div className="flex gap-2 border-t border-line px-5 py-4">
              <button
                type="button"
                onClick={() => {
                  const cleared = { ...draft, size: [], eu: [], condition: [], min: undefined, max: undefined, sale: false };
                  setDraft(cleared);
                  setOpen(false);
                  go(cleared);
                }}
                className="flex-1 rounded-full border border-line py-3 text-sm hover:border-ink"
              >
                {t("clear")}
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  go(draft);
                }}
                className="flex-[2] rounded-full bg-ink py-3 text-sm font-medium text-white hover:bg-rose-700"
              >
                {t("apply")}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium">{title}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-w-12 rounded-full border px-3.5 py-2 text-sm transition ${active ? "border-ink bg-ink text-white" : "border-line hover:border-ink"}`}
    >
      {children}
    </button>
  );
}
