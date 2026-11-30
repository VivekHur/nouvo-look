import Link from "next/link";
import { AdminOrderListQuery, countNewOrders, countOrdersByStatus, listAdminOrders } from "@/server/services/admin-orders";
import { formatRs } from "@/lib/money";
import { btn, inputCls, PageHeader } from "@/components/admin/ui";
import { muDateTime, OrderStatusBadge, ORDER_STATUS_LABEL, PAYMENT_LABEL } from "@/components/admin/order-labels";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "OPEN", label: "To handle" },
  { key: "NEW", label: "New" },
  { key: "PLACED", label: ORDER_STATUS_LABEL.PLACED },
  { key: "PAID", label: ORDER_STATUS_LABEL.PAID },
  { key: "OUT_FOR_DELIVERY", label: ORDER_STATUS_LABEL.OUT_FOR_DELIVERY },
  { key: "COMPLETED", label: ORDER_STATUS_LABEL.COMPLETED },
  { key: "CANCELLED", label: ORDER_STATUS_LABEL.CANCELLED },
  { key: "", label: "All" },
] as const;

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  // Default view: orders that still need something done.
  const query = AdminOrderListQuery.parse({ ...sp, status: sp.status === undefined ? "OPEN" : sp.status || undefined });
  const [list, counts, newCount] = await Promise.all([listAdminOrders(query), countOrdersByStatus(), countNewOrders()]);
  const countFor = (key: string) =>
    key === "OPEN"
      ? (counts.PLACED ?? 0) + (counts.PAID ?? 0) + (counts.OUT_FOR_DELIVERY ?? 0)
      : key === "NEW"
        ? newCount
        : key === ""
          ? Object.values(counts).reduce((a, b) => a + (b ?? 0), 0)
          : (counts[key as keyof typeof counts] ?? 0);
  const href = (over: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const m = { status: query.status ?? "", q: query.q, ...over };
    for (const [k, v] of Object.entries(m)) {
      if (k === "status") p.set("status", String(v ?? ""));
      else if (v !== undefined && v !== "" && !(k === "page" && Number(v) === 1)) p.set(k, String(v));
    }
    return `/admin/orders?${p.toString()}`;
  };
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));

  return (
    <div>
      <PageHeader title="Orders" subtitle="Website orders. Offline sales are in Sales history." />

      <div className="-mx-4 mb-4 flex gap-1 overflow-x-auto px-4">
        {TABS.map((tab) => {
          const active = (query.status ?? "") === tab.key;
          return (
            <Link
              key={tab.key || "all"}
              href={href({ status: tab.key, page: undefined })}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${active ? "bg-ink text-white" : "bg-white text-muted hover:text-ink"}`}
            >
              {tab.label} <span className="opacity-70">{countFor(tab.key)}</span>
            </Link>
          );
        })}
      </div>

      <form className="mb-4 flex max-w-md gap-2" action="/admin/orders">
        <input type="hidden" name="status" value={query.status ?? ""} />
        <input name="q" defaultValue={query.q} placeholder="Order number, name, phone or email" className={inputCls} />
        <button className={btn.secondary}>Search</button>
      </form>

      {list.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">No orders here.</div>
      ) : (
        <ul className="space-y-2">
          {list.items.map((o) => (
            <li key={o.id}>
              <Link
                href={`/admin/orders/${o.id}`}
                className={`flex items-center gap-3 rounded-2xl border bg-white p-3 hover:shadow-sm sm:p-4 ${o.isNew ? "border-rose-300 ring-1 ring-rose-200" : "border-line"}`}
              >
                <div className="flex -space-x-3">
                  {o.thumbs.slice(0, 3).map((t, i) => (
                    <div key={i} className="h-14 w-11 overflow-hidden rounded-lg border-2 border-white bg-blush-50">
                      {t && <img src={t} alt="" className="h-full w-full object-cover" />}
                    </div>
                  ))}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{o.displayNumber}</span>
                    {o.isNew && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">New</span>}
                    {o.unreadMessages > 0 && (
                      <span className="rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                        💬 {o.unreadMessages} new
                      </span>
                    )}
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <p className="truncate text-sm">
                    {o.customerName} <span className="text-muted">· {o.phone}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {muDateTime(o.placedAt)} · {o.itemCount} item{o.itemCount === 1 ? "" : "s"} · {PAYMENT_LABEL[o.paymentMethod]}
                    {o.hasPin ? " · 📍" : ""}
                  </p>
                </div>
                <span className="shrink-0 font-medium">{formatRs(o.total)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          {query.page > 1 && <Link className={btn.secondary} href={href({ page: query.page - 1 })}>← Previous</Link>}
          <span className="text-muted">Page {query.page} of {pages}</span>
          {query.page < pages && <Link className={btn.secondary} href={href({ page: query.page + 1 })}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
