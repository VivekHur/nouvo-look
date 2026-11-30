"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/admin-api";
import { Button, Card, inputCls } from "./ui";
import { ORDER_STATUS_LABEL } from "./order-labels";

const CONFIRM: Record<string, string> = {
  COMPLETED: "Complete this order? All its items are marked as sold (they show a “Sold” badge in the shop, then disappear).",
  CANCELLED: "Cancel this order? All its items go back on sale. This can't be undone.",
};

/** Status buttons: only the moves allowed from the current status. */
export function OrderStatusControl({ orderId, status, allowed }: { orderId: string; status: string; allowed: string[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function change(next: string) {
    if (CONFIRM[next] && !confirm(CONFIRM[next])) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/admin/orders/${orderId}/status`, { body: { status: next } });
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const order = ["PLACED", "PAID", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"];
  return (
    <Card title="Status">
      {allowed.length === 0 ? (
        <p className="text-sm text-muted">This order is {ORDER_STATUS_LABEL[status].toLowerCase()} and can't be changed any more.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {order.map((s) =>
            s === status ? (
              <span key={s} className="rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white">
                {ORDER_STATUS_LABEL[s]} ✓
              </span>
            ) : allowed.includes(s) ? (
              <Button key={s} variant={s === "CANCELLED" ? "danger" : "secondary"} disabled={busy} onClick={() => change(s)}>
                {s === "CANCELLED" ? "Cancel order" : `Mark ${ORDER_STATUS_LABEL[s].toLowerCase()}`}
              </Button>
            ) : null,
          )}
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </Card>
  );
}

export function OrderNotes({ orderId, initial }: { orderId: string; initial: string | null }) {
  const router = useRouter();
  const [notes, setNotes] = useState(initial ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  return (
    <Card title="Private notes">
      <textarea
        className={`${inputCls} min-h-20`}
        maxLength={2000}
        placeholder="e.g. delivery Saturday 10am, leave at the gate…"
        value={notes}
        onChange={(e) => {
          setNotes(e.target.value);
          setState("idle");
        }}
      />
      <div className="mt-2 flex items-center gap-2">
        <Button
          variant="secondary"
          disabled={state === "saving" || notes === (initial ?? "")}
          onClick={async () => {
            setState("saving");
            try {
              await api(`/api/v1/admin/orders/${orderId}`, { method: "PATCH", body: { adminNotes: notes } });
              setState("saved");
              router.refresh();
            } catch {
              setState("error");
            }
          }}
        >
          Save notes
        </Button>
        {state === "saved" && <span className="text-sm text-emerald-700">Saved ✓</span>}
        {state === "error" && <span className="text-sm text-red-700">Couldn't save</span>}
      </div>
    </Card>
  );
}

/** Per-item actions while the order is open: mark one item sold, or release it back on sale. */
export function OrderItemActions({ productId, canRelease }: { productId: string; canRelease: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mt-1">
      <div className="flex flex-wrap gap-3 text-xs">
        <button
          type="button"
          disabled={busy}
          className="text-rose-700 underline underline-offset-2 disabled:opacity-50"
          onClick={() => confirm("Mark this item as sold?") && run(() => api(`/api/v1/admin/products/${productId}/sell`, { body: {} }))}
        >
          Mark sold
        </button>
        {canRelease && (
          <button
            type="button"
            disabled={busy}
            className="text-muted underline underline-offset-2 hover:text-ink disabled:opacity-50"
            onClick={() =>
              confirm("Release this item? It goes back on sale and is removed from this order (the total is recalculated, the delivery fee stays).") &&
              run(() => api(`/api/v1/admin/products/${productId}/actions`, { body: { action: "release" } }))
            }
          >
            Release
          </button>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}
