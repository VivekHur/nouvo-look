import { formatRs } from "@/lib/money";

type Labels = { subtotal: string; discount: string; delivery: string; total: string };

export function OrderTotals({
  subtotal,
  discountTotal,
  deliveryFee,
  total,
  locale,
  labels,
}: { subtotal: number; discountTotal: number; deliveryFee: number; total: number; locale: string; labels: Labels }) {
  const rs = (n: number) => formatRs(n, locale);
  return (
    <dl className="space-y-2 text-sm">
      <div className="flex justify-between">
        <dt className="text-muted">{labels.subtotal}</dt>
        <dd>{rs(subtotal)}</dd>
      </div>
      {discountTotal > 0 && (
        <div className="flex justify-between text-rose-700">
          <dt>{labels.discount}</dt>
          <dd>−{rs(discountTotal)}</dd>
        </div>
      )}
      <div className="flex justify-between">
        <dt className="text-muted">{labels.delivery}</dt>
        <dd>{rs(deliveryFee)}</dd>
      </div>
      <div className="flex justify-between border-t border-line pt-3 text-base font-medium">
        <dt>{labels.total}</dt>
        <dd>{rs(total)}</dd>
      </div>
    </dl>
  );
}
