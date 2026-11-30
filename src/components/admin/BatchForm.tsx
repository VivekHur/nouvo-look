"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { EU_SIZES, LETTER_SIZES, toggleSize } from "@/lib/sizes";
import { endOfDayMuExclusive, startOfDayMu, toMuDay, toMuEndDay } from "@/lib/dates";
import { MAX_PERCENT } from "@/lib/pricing";
import { Button, ErrorBox, Field, inputCls } from "./ui";
import type { CategoryOption } from "./ProductForm";

export type BatchValues = {
  id?: string;
  name: string;
  notes: string | null;
  defaultCategoryId: string | null;
  defaultLetterSizes: string[];
  defaultEuSizes: number[];
  defaultPrice: number | null;
  defaultDiscountType: string | null;
  defaultDiscountValue: number | null;
  defaultDiscountStartsAt: Date | string | null;
  defaultDiscountEndsAt: Date | string | null;
};

export function BatchForm({
  initial,
  categories,
  onDone,
}: {
  initial?: BatchValues;
  categories: CategoryOption[];
  onDone?: () => void;
}) {
  const router = useRouter();
  const start = initial?.defaultDiscountStartsAt ? new Date(initial.defaultDiscountStartsAt) : null;
  const end = initial?.defaultDiscountEndsAt ? new Date(initial.defaultDiscountEndsAt) : null;
  const [f, setF] = useState({
    name: initial?.name ?? "",
    notes: initial?.notes ?? "",
    categoryId: initial?.defaultCategoryId ?? "",
    letterSizes: initial?.defaultLetterSizes ?? [],
    euSizes: initial?.defaultEuSizes ?? [],
    price: initial?.defaultPrice ? String(initial.defaultPrice) : "",
    discountType: initial?.defaultDiscountType ?? "NONE",
    discountValue: initial?.defaultDiscountValue ? String(initial.defaultDiscountValue) : "",
    discountStart: start ? toMuDay(start) : "",
    discountEnd: end ? toMuEndDay(end) : "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setProblems([]);
    const hasDiscount = f.discountType !== "NONE";
    const body = {
      name: f.name,
      notes: f.notes || null,
      defaultCategoryId: f.categoryId || null,
      defaultLetterSizes: f.letterSizes,
      defaultEuSizes: f.euSizes,
      defaultPrice: f.price ? Math.round(Number(f.price)) : null,
      defaultDiscountType: hasDiscount ? f.discountType : null,
      defaultDiscountValue: hasDiscount && f.discountValue ? Math.round(Number(f.discountValue)) : null,
      defaultDiscountStartsAt: hasDiscount && f.discountStart ? startOfDayMu(f.discountStart).toISOString() : null,
      defaultDiscountEndsAt: hasDiscount && f.discountEnd ? endOfDayMuExclusive(f.discountEnd).toISOString() : null,
    };
    try {
      if (initial?.id) {
        await api(`/api/v1/admin/batches/${initial.id}`, { method: "PUT", body });
        router.refresh();
        onDone?.();
      } else {
        const b = await api<{ id: string }>("/api/v1/admin/batches", { body });
        router.push(`/admin/batches/${b.id}`);
        router.refresh();
      }
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setProblems(err.problems.filter((x) => x !== errorMessage(err)));
    } finally {
      setBusy(false);
    }
  }

  const chip = (active: boolean) =>
    `min-w-11 rounded-full border px-3 py-1.5 text-sm ${active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-rose-600"}`;

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Batch name" required hint='e.g. "December drop"'>
          <input className={inputCls} required maxLength={80} value={f.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Notes" hint="Only visible to you.">
          <input className={inputCls} maxLength={1000} value={f.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </div>

      <div className="rounded-xl bg-blush-50 p-4">
        <p className="text-sm font-medium">Defaults for new items in this batch</p>
        <p className="text-xs text-muted">They pre-fill each new item; you can change any item afterwards. Changing them later doesn't affect existing items.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Category">
            <select className={inputCls} value={f.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">None</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Price (Rs)">
            <input className={inputCls} type="number" min={0} step={1} value={f.price} onChange={(e) => set("price", e.target.value)} />
          </Field>
          <div>
            <p className="text-sm font-medium">Letter size</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {LETTER_SIZES.map((s) => (
                <button type="button" key={s} className={chip(f.letterSizes.includes(s))} onClick={() => set("letterSizes", toggleSize(f.letterSizes, s, LETTER_SIZES))}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-sm font-medium">EU size</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {EU_SIZES.map((s) => (
                <button type="button" key={s} className={chip(f.euSizes.includes(s))} onClick={() => set("euSizes", toggleSize(f.euSizes, s, EU_SIZES))}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <Field label="Discount">
            <select className={inputCls} value={f.discountType} onChange={(e) => set("discountType", e.target.value)}>
              <option value="NONE">None</option>
              <option value="SALE_PRICE">Sale price</option>
              <option value="PERCENT">Percentage</option>
            </select>
          </Field>
          {f.discountType !== "NONE" && (
            <>
              <Field label={f.discountType === "PERCENT" ? `Percentage off (1–${MAX_PERCENT})` : "Sale price (Rs)"}>
                <input className={inputCls} type="number" min={1} step={1} value={f.discountValue} onChange={(e) => set("discountValue", e.target.value)} />
              </Field>
              <Field label="Discount starts on">
                <input className={inputCls} type="date" value={f.discountStart} onChange={(e) => set("discountStart", e.target.value)} />
              </Field>
              <Field label="Discount ends on (inclusive)">
                <input className={inputCls} type="date" value={f.discountEnd} onChange={(e) => set("discountEnd", e.target.value)} />
              </Field>
            </>
          )}
        </div>
      </div>

      <ErrorBox message={error} problems={problems} />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : initial?.id ? "Save batch" : "Create batch"}
        </Button>
        {onDone && (
          <Button variant="secondary" onClick={onDone} disabled={busy}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
