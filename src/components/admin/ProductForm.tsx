"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { EU_SIZES, LETTER_SIZES, toggleSize } from "@/lib/sizes";
import { MEASUREMENT_LABELS, type MeasurementField } from "@/lib/measurements";
import { computePrice, MAX_PERCENT, type DiscountType } from "@/lib/pricing";
import { endOfDayMuExclusive, startOfDayMu, toMuDay, toMuEndDay } from "@/lib/dates";
import { formatRs } from "@/lib/money";
import { Button, Card, CONDITION_LABEL, ErrorBox, Field, inputCls } from "./ui";
import { LocalPhotoPicker, type LocalPhoto } from "./LocalPhotoPicker";

export type CategoryOption = { id: string; nameEn: string; measurementFields: string[]; active: boolean };
export type BatchOption = { id: string; name: string };

export type ProductFormValues = {
  titleEn: string;
  titleFr: string | null;
  descriptionEn: string;
  descriptionFr: string | null;
  categoryId: string | null;
  batchId: string | null;
  brand: string | null;
  letterSizes: string[];
  euSizes: number[];
  sizeNotes: string | null;
  measurements: Record<string, number>;
  condition: string | null;
  price: number;
  discountType: DiscountType;
  discountValue: number | null;
  discountStartsAt: Date | string | null;
  discountEndsAt: Date | string | null;
};

type State = {
  titleEn: string;
  titleFr: string;
  descriptionEn: string;
  descriptionFr: string;
  categoryId: string;
  batchId: string;
  brand: string;
  letterSizes: string[];
  euSizes: number[];
  sizeNotes: string;
  measurements: Record<string, string>;
  condition: string;
  price: string;
  discountType: DiscountType;
  discountValue: string;
  discountStart: string;
  discountEnd: string;
};

const toDate = (d: Date | string | null) => (d ? new Date(d) : null);

function toState(v: ProductFormValues): State {
  const start = toDate(v.discountStartsAt);
  const end = toDate(v.discountEndsAt);
  return {
    titleEn: v.titleEn ?? "",
    titleFr: v.titleFr ?? "",
    descriptionEn: v.descriptionEn ?? "",
    descriptionFr: v.descriptionFr ?? "",
    categoryId: v.categoryId ?? "",
    batchId: v.batchId ?? "",
    brand: v.brand ?? "",
    letterSizes: v.letterSizes ?? [],
    euSizes: v.euSizes ?? [],
    sizeNotes: v.sizeNotes ?? "",
    measurements: Object.fromEntries(Object.entries(v.measurements ?? {}).map(([k, n]) => [k, String(n)])),
    condition: v.condition ?? "",
    price: v.price ? String(v.price) : "",
    discountType: v.discountType ?? "NONE",
    discountValue: v.discountValue ? String(v.discountValue) : "",
    discountStart: start ? toMuDay(start) : "",
    discountEnd: end ? toMuEndDay(end) : "",
  };
}

const int = (s: string) => (s.trim() === "" ? null : Math.round(Number(s)));

function toPayload(s: State) {
  const measurements: Record<string, number> = {};
  for (const [k, v] of Object.entries(s.measurements)) {
    const n = Number(v);
    if (v.trim() !== "" && Number.isFinite(n) && n > 0) measurements[k] = n;
  }
  const hasDiscount = s.discountType !== "NONE";
  return {
    titleEn: s.titleEn,
    titleFr: s.titleFr || null,
    descriptionEn: s.descriptionEn,
    descriptionFr: s.descriptionFr || null,
    categoryId: s.categoryId || null,
    batchId: s.batchId || null,
    brand: s.brand || null,
    letterSizes: s.letterSizes,
    euSizes: s.euSizes,
    sizeNotes: s.sizeNotes || null,
    measurements,
    condition: s.condition || null,
    price: int(s.price) ?? 0,
    discountType: s.discountType,
    discountValue: hasDiscount ? int(s.discountValue) : null,
    discountStartsAt: hasDiscount && s.discountStart ? startOfDayMu(s.discountStart).toISOString() : null,
    discountEndsAt: hasDiscount && s.discountEnd ? endOfDayMuExclusive(s.discountEnd).toISOString() : null,
  };
}

export function ProductForm({
  mode,
  productId,
  initial,
  categories,
  batches,
}: {
  mode: "create" | "edit";
  productId?: string;
  initial: ProductFormValues;
  categories: CategoryOption[];
  batches: BatchOption[];
}) {
  const router = useRouter();
  const [s, setS] = useState<State>(() => toState(initial));
  const [photos, setPhotos] = useState<LocalPhoto[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof State>(key: K, value: State[K]) => {
    setS((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const category = categories.find((c) => c.id === s.categoryId);
  const payload = useMemo(() => toPayload(s), [s]);
  const preview = useMemo(
    () =>
      computePrice({
        price: payload.price,
        discountType: payload.discountType,
        discountValue: payload.discountValue,
        discountStartsAt: payload.discountStartsAt ? new Date(payload.discountStartsAt) : null,
        discountEndsAt: payload.discountEndsAt ? new Date(payload.discountEndsAt) : null,
      }),
    [payload],
  );

  async function submit(publish: boolean) {
    setError(null);
    setProblems([]);
    try {
      if (mode === "edit") {
        setBusy("Saving…");
        await api(`/api/v1/admin/products/${productId}`, { method: "PATCH", body: payload });
        setSaved(true);
        router.refresh();
        return;
      }

      setBusy("Saving…");
      const created = await api<{ id: string }>("/api/v1/admin/products", { body: payload });
      const failed: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        setBusy(`Uploading photo ${i + 1} of ${photos.length}…`);
        try {
          await api(`/api/v1/admin/products/${created.id}/images`, { file: photos[i].file });
        } catch (e) {
          failed.push(`${photos[i].file.name}: ${errorMessage(e)}`);
        }
      }
      let notice = failed.length ? "photos-failed" : "created";
      if (publish && !failed.length) {
        setBusy("Putting on sale…");
        try {
          await api(`/api/v1/admin/products/${created.id}/actions`, { body: { action: "publish" } });
          notice = "published";
        } catch {
          notice = "created-not-published";
        }
      }
      router.push(`/admin/products/${created.id}?notice=${notice}`);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiClientError) setProblems(e.problems.filter((p) => p !== errorMessage(e)));
      setBusy(null);
    } finally {
      if (mode === "edit") setBusy(null);
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      className="space-y-4"
    >
      {mode === "create" && (
        <Card title="Photos" actions={<span className="text-xs text-muted">The first photo is the main one</span>}>
          <LocalPhotoPicker photos={photos} onChange={setPhotos} />
        </Card>
      )}

      <Card title="Details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title (English)" required>
            <input className={inputCls} value={s.titleEn} maxLength={120} onChange={(e) => set("titleEn", e.target.value)} />
          </Field>
          <Field label="Title (French)" hint="Optional. English is shown if empty.">
            <input className={inputCls} value={s.titleFr} maxLength={120} onChange={(e) => set("titleFr", e.target.value)} />
          </Field>
          <Field label="Description (English)" required>
            <textarea
              className={`${inputCls} min-h-28`}
              value={s.descriptionEn}
              maxLength={5000}
              onChange={(e) => set("descriptionEn", e.target.value)}
            />
          </Field>
          <Field label="Description (French)" hint="Optional.">
            <textarea
              className={`${inputCls} min-h-28`}
              value={s.descriptionFr}
              maxLength={5000}
              onChange={(e) => set("descriptionFr", e.target.value)}
            />
          </Field>
          <Field label="Category" required>
            <select className={inputCls} value={s.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Choose…</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nameEn}
                  {!c.active ? " (inactive)" : ""}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Brand" hint="Optional.">
            <input className={inputCls} value={s.brand} maxLength={60} onChange={(e) => set("brand", e.target.value)} />
          </Field>
          <Field label="Batch" hint="Optional.">
            <select className={inputCls} value={s.batchId} onChange={(e) => set("batchId", e.target.value)}>
              <option value="">No batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Size & condition">
        <div className="space-y-5">
          <div>
            <p className="text-sm font-medium">Letter size</p>
            <p className="text-xs text-muted">Pick one, or two neighbouring sizes (e.g. S/M).</p>
            <SizePicker
              options={LETTER_SIZES}
              value={s.letterSizes}
              onChange={(v) => set("letterSizes", v as string[])}
            />
          </div>
          <div>
            <p className="text-sm font-medium">EU size</p>
            <SizePicker options={EU_SIZES} value={s.euSizes} onChange={(v) => set("euSizes", v as number[])} />
          </div>
          <Field label="Size notes" hint='Optional, e.g. "fits small", "oversized".'>
            <input className={inputCls} value={s.sizeNotes} maxLength={200} onChange={(e) => set("sizeNotes", e.target.value)} />
          </Field>

          <div>
            <p className="text-sm font-medium">Measurements (cm)</p>
            {!category ? (
              <p className="mt-1 text-xs text-muted">Choose a category to see its measurement fields.</p>
            ) : category.measurementFields.length === 0 ? (
              <p className="mt-1 text-xs text-muted">This category has no measurement fields.</p>
            ) : (
              <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {category.measurementFields.map((f) => (
                  <Field key={f} label={MEASUREMENT_LABELS[f as MeasurementField]?.en ?? f}>
                    <input
                      className={inputCls}
                      inputMode="decimal"
                      type="number"
                      min={0}
                      max={300}
                      step={0.5}
                      value={s.measurements[f] ?? ""}
                      onChange={(e) => set("measurements", { ...s.measurements, [f]: e.target.value })}
                    />
                  </Field>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-sm font-medium">
              Condition <span className="text-rose-600">*</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {Object.entries(CONDITION_LABEL).map(([value, label]) => (
                <Chip key={value} active={s.condition === value} onClick={() => set("condition", value)}>
                  {label}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      </Card>

      <Card title="Price">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price (Rs)" required>
            <input
              className={inputCls}
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              value={s.price}
              onChange={(e) => set("price", e.target.value)}
            />
          </Field>
          <div>
            <p className="text-sm font-medium">Discount</p>
            <div className="mt-1 flex flex-wrap gap-2">
              {(
                [
                  ["NONE", "None"],
                  ["SALE_PRICE", "Sale price"],
                  ["PERCENT", "Percentage"],
                ] as const
              ).map(([value, label]) => (
                <Chip key={value} active={s.discountType === value} onClick={() => set("discountType", value)}>
                  {label}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        {s.discountType !== "NONE" && (
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label={s.discountType === "PERCENT" ? `Percentage off (1–${MAX_PERCENT})` : "Sale price (Rs)"} required>
              <input
                className={inputCls}
                type="number"
                inputMode="numeric"
                min={1}
                step={1}
                value={s.discountValue}
                onChange={(e) => set("discountValue", e.target.value)}
              />
            </Field>
            <Field label="Starts on" hint="Optional. Leave empty to start now.">
              <input className={inputCls} type="date" value={s.discountStart} onChange={(e) => set("discountStart", e.target.value)} />
            </Field>
            <Field label="Ends on (inclusive)" hint="Optional. Leave empty for no end date.">
              <input className={inputCls} type="date" value={s.discountEnd} onChange={(e) => set("discountEnd", e.target.value)} />
            </Field>
          </div>
        )}

        {payload.price > 0 && (
          <p className="mt-4 text-sm">
            Customers see today:{" "}
            {preview.onSale ? (
              <>
                <span className="font-semibold text-rose-700">{formatRs(preview.finalPrice)}</span>{" "}
                <s className="text-muted">{formatRs(preview.originalPrice)}</s>
              </>
            ) : (
              <span className="font-semibold">{formatRs(preview.originalPrice)}</span>
            )}
            {s.discountType !== "NONE" && !preview.onSale && (
              <span className="text-muted"> (discount not active today, or not valid yet)</span>
            )}
          </p>
        )}
      </Card>

      <ErrorBox message={error} problems={problems} />

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-2 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        {mode === "create" ? (
          <>
            <Button type="submit" variant="secondary" disabled={!!busy}>
              Save as draft
            </Button>
            <Button onClick={() => submit(true)} disabled={!!busy}>
              Save & put on sale
            </Button>
          </>
        ) : (
          <Button type="submit" disabled={!!busy}>
            Save changes
          </Button>
        )}
        {busy && <span className="text-sm text-muted">{busy}</span>}
        {saved && !busy && <span className="text-sm text-emerald-700">Saved ✓</span>}
      </div>
    </form>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-w-11 rounded-full border px-3 py-1.5 text-sm transition ${
        active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-rose-600"
      }`}
    >
      {children}
    </button>
  );
}

function SizePicker<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly T[];
  value: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {options.map((o) => (
        <Chip key={o} active={value.includes(o)} onClick={() => onChange(toggleSize(value, o, options))}>
          {o}
        </Chip>
      ))}
    </div>
  );
}
