"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { formatOrderNumber, formatRs } from "@/lib/money";
import { todayMu } from "@/lib/dates";
import { Button, Card, ErrorBox, Field, inputCls, StatusBadge } from "./ui";

type Props = {
  productId: string;
  slug: string;
  status: string;
  finalPrice: number;
  publishProblems: string[];
  reservedBy: { id: string; number: number; customerName: string } | null;
  soldAt: Date | string | null;
};

/** Status panel: put on sale, hide, mark as sold, release, delete. */
export function ProductActions(p: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [selling, setSelling] = useState(false);

  async function run(fn: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setError(null);
    setProblems([]);
    try {
      await fn();
      after ? after() : router.refresh();
    } catch (e) {
      setError(errorMessage(e));
      if (e instanceof ApiClientError) setProblems(e.problems);
    } finally {
      setBusy(false);
    }
  }

  const action = (a: string) => () => run(() => api(`/api/v1/admin/products/${p.productId}/actions`, { body: { action: a } }));

  return (
    <Card
      title={<span className="flex items-center gap-2">Status <StatusBadge status={p.status} /></span>}
      actions={
        ["AVAILABLE", "RESERVED", "SOLD"].includes(p.status) && (
          <a href={`/en/product/${p.slug}`} target="_blank" rel="noopener" className="text-sm text-rose-700 underline">
            View in shop ↗
          </a>
        )
      }
    >
      <div className="space-y-3 text-sm">
        {p.status === "DRAFT" && (
          <>
            {p.publishProblems.length > 0 ? (
              <div>
                <p className="text-muted">Before this item can go on sale:</p>
                <ul className="mt-1 list-inside list-disc">
                  {p.publishProblems.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-muted">Ready to go on sale.</p>
            )}
            <Button onClick={action("publish")} disabled={busy || p.publishProblems.length > 0}>
              Put on sale
            </Button>
          </>
        )}

        {p.status === "AVAILABLE" && (
          <>
            <p className="text-muted">Visible in the shop and can be ordered.</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setSelling(true)} disabled={busy}>
                Mark as sold…
              </Button>
              <Button variant="secondary" onClick={action("hide")} disabled={busy}>
                Hide from shop
              </Button>
            </div>
          </>
        )}

        {p.status === "HIDDEN" && (
          <>
            <p className="text-muted">Not visible in the shop.</p>
            <Button onClick={action("unhide")} disabled={busy}>
              Put back on sale
            </Button>
          </>
        )}

        {p.status === "RESERVED" && (
          <>
            <p>
              Reserved in order{" "}
              {p.reservedBy ? (
                <Link className="font-medium text-rose-700 underline" href={`/admin/orders/${p.reservedBy.id}`}>
                  {formatOrderNumber(p.reservedBy.number)}
                </Link>
              ) : (
                "(unknown)"
              )}
              {p.reservedBy && <> for {p.reservedBy.customerName}</>}.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() =>
                  confirm("Mark this item as sold?") &&
                  run(() => api(`/api/v1/admin/products/${p.productId}/sell`, { body: {} }))
                }
                disabled={busy}
              >
                Mark as sold
              </Button>
              <Button
                variant="secondary"
                onClick={() =>
                  confirm("Release this item? It goes back on sale and is removed from the order (the order total is recalculated).") &&
                  action("release")()
                }
                disabled={busy}
              >
                Release (back on sale)
              </Button>
            </div>
          </>
        )}

        {p.status === "SOLD" && (
          <p className="text-muted">
            Sold{p.soldAt ? ` on ${new Date(p.soldAt).toLocaleDateString("en-GB", { timeZone: "Indian/Mauritius" })}` : ""}. It
            shows in the shop with a “Sold” badge for the number of days set in Settings, then disappears automatically.
          </p>
        )}

        <ErrorBox message={error} problems={problems.filter((x) => x !== error)} />

        {p.status !== "RESERVED" && (
          <div className="border-t border-line pt-3">
            <Button
              variant="danger"
              disabled={busy}
              onClick={() =>
                confirm("Delete this product? It disappears from the shop and admin. Past sales keep their records.") &&
                run(
                  () => api(`/api/v1/admin/products/${p.productId}`, { method: "DELETE" }),
                  () => {
                    router.push("/admin/products");
                    router.refresh();
                  },
                )
              }
            >
              Delete product
            </Button>
          </div>
        )}
      </div>

      {selling && (
        <SellDialog
          productId={p.productId}
          defaultPrice={p.finalPrice}
          onClose={() => setSelling(false)}
          onDone={() => {
            setSelling(false);
            router.refresh();
          }}
        />
      )}
    </Card>
  );
}

/** Offline sale (Instagram, in person...): recorded in sales history. */
function SellDialog({
  productId,
  defaultPrice,
  onClose,
  onDone,
}: {
  productId: string;
  defaultPrice: number;
  onClose: () => void;
  onDone: () => void;
}) {
  const [f, setF] = useState({
    customerName: "",
    phone: "",
    email: "",
    paymentMethod: "CASH",
    finalPrice: String(defaultPrice),
    deliveryFee: "0",
    soldOn: todayMu(),
    notes: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/v1/admin/products/${productId}/sell`, {
        body: {
          customerName: f.customerName,
          phone: f.phone || null,
          email: f.email || null,
          paymentMethod: f.paymentMethod,
          finalPrice: Math.round(Number(f.finalPrice)),
          deliveryFee: Math.round(Number(f.deliveryFee || 0)),
          soldOn: f.soldOn,
          notes: f.notes || null,
        },
      });
      onDone();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setProblems(err.problems);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 sm:items-center" role="dialog" aria-modal="true">
      <form onSubmit={submit} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 sm:rounded-2xl">
        <h2 className="text-lg font-semibold">Mark as sold (outside the website)</h2>
        <p className="mt-1 text-sm text-muted">For sales on Instagram, in person, etc. This is saved in your sales history.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Field label="Customer name" required className="sm:col-span-2">
            <input className={inputCls} required value={f.customerName} onChange={set("customerName")} maxLength={100} />
          </Field>
          <Field label="Phone">
            <input className={inputCls} type="tel" value={f.phone} onChange={set("phone")} maxLength={30} />
          </Field>
          <Field label="Email">
            <input className={inputCls} type="email" value={f.email} onChange={set("email")} />
          </Field>
          <Field label="Payment method" required>
            <select className={inputCls} value={f.paymentMethod} onChange={set("paymentMethod")}>
              <option value="CASH">Cash</option>
              <option value="QR">QR / bank transfer</option>
              <option value="ON_DELIVERY">Paid on delivery</option>
              <option value="OTHER">Other</option>
            </select>
          </Field>
          <Field label="Sale date" required>
            <input className={inputCls} type="date" required max={todayMu()} value={f.soldOn} onChange={set("soldOn")} />
          </Field>
          <Field label="Final price (Rs)" required hint={`Listed price today: ${formatRs(defaultPrice)}`}>
            <input className={inputCls} type="number" min={0} step={1} required value={f.finalPrice} onChange={set("finalPrice")} />
          </Field>
          <Field label="Delivery fee charged (Rs)">
            <input className={inputCls} type="number" min={0} step={1} value={f.deliveryFee} onChange={set("deliveryFee")} />
          </Field>
          <Field label="Notes" className="sm:col-span-2">
            <textarea className={inputCls} value={f.notes} onChange={set("notes")} maxLength={1000} />
          </Field>
        </div>
        <div className="mt-3">
          <ErrorBox message={error} problems={problems.filter((x) => x !== error)} />
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : "Mark as sold"}
          </Button>
        </div>
      </form>
    </div>
  );
}
