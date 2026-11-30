"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/admin-api";
import { MEASUREMENT_FIELDS, MEASUREMENT_LABELS } from "@/lib/measurements";
import { Button, Card, inputCls } from "./ui";

export type CategoryRow = {
  id: string;
  nameEn: string;
  nameFr: string;
  sortOrder: number;
  active: boolean;
  measurementFields: string[];
  productCount: number;
};

type Draft = Omit<CategoryRow, "id" | "productCount">;
const EMPTY: Draft = { nameEn: "", nameFr: "", sortOrder: 0, active: true, measurementFields: [] };

export function CategoryManager({ categories }: { categories: CategoryRow[] }) {
  return (
    <div className="space-y-4">
      {categories.map((c) => (
        <CategoryEditor key={`${c.id}-${c.nameEn}-${c.nameFr}-${c.sortOrder}-${c.active}-${c.measurementFields.join()}`} category={c} />
      ))}
      <CategoryEditor
        key={`new-${categories.length}`}
        category={{ ...EMPTY, sortOrder: (categories.at(-1)?.sortOrder ?? 0) + 10 }}
      />
    </div>
  );
}

function CategoryEditor({ category }: { category: Draft & Partial<Pick<CategoryRow, "id" | "productCount">> }) {
  const router = useRouter();
  const isNew = !category.id;
  const [d, setD] = useState<Draft>({
    nameEn: category.nameEn,
    nameFr: category.nameFr,
    sortOrder: category.sortOrder,
    active: category.active,
    measurementFields: category.measurementFields,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setD((p) => ({ ...p, [k]: v }));
    setSaved(false);
  };

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setSaved(true);
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title={isNew ? "Add a category" : category.nameEn}
      actions={!isNew && <span className="text-xs text-muted">{category.productCount} product(s)</span>}
    >
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          run(() =>
            isNew
              ? api("/api/v1/admin/categories", { body: d })
              : api(`/api/v1/admin/categories/${category.id}`, { method: "PATCH", body: d }),
          );
        }}
      >
        <div className="grid gap-3 sm:grid-cols-[1fr_1fr_110px]">
          <input className={inputCls} required placeholder="Name (English)" maxLength={60} value={d.nameEn} onChange={(e) => set("nameEn", e.target.value)} />
          <input className={inputCls} required placeholder="Name (French)" maxLength={60} value={d.nameFr} onChange={(e) => set("nameFr", e.target.value)} />
          <input
            className={inputCls}
            type="number"
            min={0}
            title="Display order (lower comes first)"
            aria-label="Display order"
            value={d.sortOrder}
            onChange={(e) => set("sortOrder", Number(e.target.value))}
          />
        </div>
        <div>
          <p className="text-sm font-medium">Measurements for this category (cm)</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            {MEASUREMENT_FIELDS.map((f) => (
              <label key={f} className="flex items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={d.measurementFields.includes(f)}
                  onChange={(e) =>
                    set(
                      "measurementFields",
                      e.target.checked
                        ? MEASUREMENT_FIELDS.filter((x) => x === f || d.measurementFields.includes(x))
                        : d.measurementFields.filter((x) => x !== f),
                    )
                  }
                />
                {MEASUREMENT_LABELS[f].en}
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-1.5 text-sm">
          <input type="checkbox" checked={d.active} onChange={(e) => set("active", e.target.checked)} />
          Active (shown in the shop's filters)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" disabled={busy}>
            {isNew ? "Add category" : "Save"}
          </Button>
          {!isNew && (
            <Button
              variant="danger"
              disabled={busy}
              onClick={() => confirm(`Delete “${category.nameEn}”?`) && run(() => api(`/api/v1/admin/categories/${category.id}`, { method: "DELETE" }))}
            >
              Delete
            </Button>
          )}
          {saved && !busy && !isNew && <span className="text-sm text-emerald-700">Saved ✓</span>}
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
      </form>
    </Card>
  );
}
