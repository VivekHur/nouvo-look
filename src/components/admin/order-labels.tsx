export const ORDER_STATUS_LABEL: Record<string, string> = {
  PLACED: "Placed",
  PAID: "Paid",
  OUT_FOR_DELIVERY: "Out for delivery",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const ORDER_STATUS_STYLE: Record<string, string> = {
  PLACED: "bg-amber-50 text-amber-800",
  PAID: "bg-sky-50 text-sky-800",
  OUT_FOR_DELIVERY: "bg-violet-50 text-violet-800",
  COMPLETED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-slate-100 text-slate-600",
};

export const PAYMENT_LABEL: Record<string, string> = {
  QR: "Pay by QR",
  ON_DELIVERY: "Pay on delivery",
  CASH: "Cash",
  OTHER: "Other",
};

export function OrderStatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${ORDER_STATUS_STYLE[status] ?? ""}`}>
      {ORDER_STATUS_LABEL[status] ?? status}
    </span>
  );
}

export const muDateTime = (d: Date | string | null | undefined) =>
  d
    ? new Date(d).toLocaleString("en-GB", { timeZone: "Indian/Mauritius", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";
