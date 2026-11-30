"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { Button, Card, CONDITION_LABEL, inputCls, PriceTag, StatusBadge } from "./ui";

export type BatchItem = {
  id: string;
  titleEn: string;
  price: number;
  condition: string | null;
  status: string;
  thumbUrl: string | null;
  pricing: { originalPrice: number; finalPrice: number; onSale: boolean };
  publishProblems: string[];
};

/** Quick edit for a batch's items: title, price, condition, then put on sale. */
export function BatchItemsGrid({ items }: { items: BatchItem[] }) {
  const router = useRouter();
  const [publishing, setPublishing] = useState<string | null>(null);
  const ready = items.filter((i) => i.status === "DRAFT" && i.publishProblems.length === 0);

  async function publishAllReady() {
    let failed = 0;
    for (let n = 0; n < ready.length; n++) {
      setPublishing(`Putting on sale ${n + 1} of ${ready.length}…`);
      try {
        await api(`/api/v1/admin/products/${ready[n].id}/actions`, { body: { action: "publish" } });
      } catch {
        failed++;
      }
    }
    setPublishing(failed ? `${failed} item(s) could not be put on sale` : null);
    router.refresh();
  }

  if (items.length === 0) {
    return (
      <Card title="Items">
        <p className="text-sm text-muted">No items yet. Upload photos above, or add a product manually.</p>
      </Card>
    );
  }

  return (
    <Card
      title={`Items (${items.length})`}
      actions={
        <div className="flex items-center gap-2">
          {publishing && <span className="text-sm text-muted">{publishing}</span>}
          <Button onClick={publishAllReady} disabled={!ready.length || !!publishing}>
            Put all ready drafts on sale ({ready.length})
          </Button>
        </div>
      }
    >
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <ItemRow key={`${item.id}-${item.titleEn}-${item.price}-${item.condition}-${item.status}`} item={item} />
        ))}
      </ul>
    </Card>
  );
}

function ItemRow({ item }: { item: BatchItem }) {
  const router = useRouter();
  const [title, setTitle] = useState(item.titleEn);
  const [price, setPrice] = useState(item.price ? String(item.price) : "");
  const [condition, setCondition] = useState(item.condition ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = title !== item.titleEn || price !== (item.price ? String(item.price) : "") || condition !== (item.condition ?? "");
  const editable = item.status === "DRAFT" || item.status === "AVAILABLE" || item.status === "HIDDEN";

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/admin/products/${item.id}`, {
        method: "PATCH",
        body: { titleEn: title, price: price ? Math.round(Number(price)) : 0, condition: condition || null },
      });
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/admin/products/${item.id}/actions`, { body: { action: "publish" } });
      router.refresh();
    } catch (e) {
      setError(e instanceof ApiClientError && e.problems.length ? e.problems.join(" · ") : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="flex gap-3 py-3">
      <Link href={`/admin/products/${item.id}`} className="h-24 w-18 shrink-0 overflow-hidden rounded-lg bg-blush-50">
        {item.thumbUrl && <img src={item.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </Link>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={item.status} />
          {item.price > 0 && <PriceTag pricing={item.pricing} />}
          <Link href={`/admin/products/${item.id}`} className="ml-auto text-sm text-rose-700 underline">
            Edit all details
          </Link>
        </div>
        {editable && (
          <div className="grid gap-2 sm:grid-cols-[1fr_110px_150px_auto]">
            <input className={inputCls} placeholder="Title (English)" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
            <input className={inputCls} placeholder="Price" type="number" min={0} step={1} value={price} onChange={(e) => setPrice(e.target.value)} />
            <select className={inputCls} value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">Condition…</option>
              {Object.entries(CONDITION_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={save} disabled={!dirty || busy}>
                Save
              </Button>
              {item.status === "DRAFT" && (
                <Button onClick={publish} disabled={dirty || busy || item.publishProblems.length > 0}>
                  Put on sale
                </Button>
              )}
            </div>
          </div>
        )}
        {item.status === "DRAFT" && item.publishProblems.length > 0 && (
          <p className="text-xs text-muted">Still needed: {item.publishProblems.join(" · ")}</p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
      </div>
    </li>
  );
}
