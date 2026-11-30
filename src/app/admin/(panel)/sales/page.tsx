import Link from "next/link";
import { listSales, SALES_PAGE_LIMIT, SalesQuery, salesFilterOptions, withDefaultPeriod } from "@/server/services/sales";
import { formatRs } from "@/lib/money";
import { todayMu } from "@/lib/dates";
import { btn, Field, inputCls, PageHeader } from "@/components/admin/ui";
import { muDateTime, PAYMENT_LABEL } from "@/components/admin/order-labels";

export const dynamic = "force-dynamic";

function monthRange(offset: number) {
  const [y, m] = todayMu().split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + offset, 1));
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
  return { from: d.toISOString().slice(0, 10), to: last.toISOString().slice(0, 10) };
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const filters = withDefaultPeriod(
    SalesQuery.parse({ ...sp, categoryId: sp.categoryId || undefined, batchId: sp.batchId || undefined, paymentMethod: sp.paymentMethod || undefined }),
  );
  const [sales, options] = await Promise.all([listSales(filters), salesFilterOptions()]);
  const qs = (over: Record<string, string | undefined> = {}) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...filters, ...over })) if (v) p.set(k, String(v));
    return p.toString();
  };
  const today = todayMu();
  const presets = [
    { label: "Today", from: today, to: today },
    { label: "This month", ...monthRange(0) },
    { label: "Last month", ...monthRange(-1) },
    { label: "This year", from: `${today.slice(0, 4)}-01-01`, to: today },
  ];
  const t = sales.totals;

  return (
    <div>
      <PageHeader
        title="Sales history"
        subtitle="Every item sold, on the website or offline, as it was at the time of sale."
        actions={
          <a href={`/api/v1/admin/sales/export?${qs()}`} className={btn.primary}>
            Download CSV
          </a>
        }
      />

      <form action="/admin/sales" className="rounded-2xl border border-line bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="From">
            <input type="date" name="from" defaultValue={filters.from} max={today} className={inputCls} />
          </Field>
          <Field label="To">
            <input type="date" name="to" defaultValue={filters.to} max={today} className={inputCls} />
          </Field>
          <Field label="Category">
            <select name="categoryId" defaultValue={filters.categoryId ?? ""} className={inputCls}>
              <option value="">All</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Batch">
            <select name="batchId" defaultValue={filters.batchId ?? ""} className={inputCls}>
              <option value="">All</option>
              {options.batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Payment method">
            <select name="paymentMethod" defaultValue={filters.paymentMethod ?? ""} className={inputCls}>
              <option value="">All</option>
              {Object.entries(PAYMENT_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button className={btn.secondary}>Apply filters</button>
          {presets.map((p) => (
            <Link key={p.label} href={`/admin/sales?${qs({ from: p.from, to: p.to })}`} className="rounded-full bg-blush-50 px-3 py-1.5 text-sm hover:bg-blush-100">
              {p.label}
            </Link>
          ))}
          <Link href="/admin/sales" className="text-sm text-muted underline">
            Reset
          </Link>
        </div>
      </form>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label="Items sold" value={String(t.itemsSold)} hint={`${t.orders} order${t.orders === 1 ? "" : "s"}`} />
        <Stat label="Item sales" value={formatRs(t.itemRevenue)} />
        <Stat label="Discounts given" value={formatRs(t.discounts)} hint={`on ${formatRs(t.originalValue)} original value`} />
        <Stat label="Delivery fees" value={formatRs(t.deliveryFees)} hint="whole orders only" />
        <Stat label="Total" value={formatRs(t.total)} strong />
      </div>

      {sales.items.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">No sales in this period.</div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-white">
          <ul className="divide-y divide-line lg:hidden">
            {sales.items.map((s) => (
              <li key={s.id} className="flex gap-3 p-3">
                <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-blush-50">{s.imageUrl && <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />}</div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="truncate font-medium">{s.title}</p>
                  <p className="text-xs text-muted">{[s.categoryName, s.sizes, s.batchName].filter(Boolean).join(" · ")}</p>
                  <p className="text-xs text-muted">
                    {muDateTime(s.soldAt)} ·{" "}
                    <Link href={`/admin/orders/${s.orderId}`} className="underline">{s.orderNumber}</Link> · {s.customerName} · {PAYMENT_LABEL[s.paymentMethod]}
                    {s.source === "OFFLINE" ? " · offline" : ""}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-medium">{formatRs(s.finalPrice)}</p>
                  {s.discountAmount > 0 && <s className="text-xs text-muted">{formatRs(s.originalPrice)}</s>}
                </div>
              </li>
            ))}
          </ul>
          <table className="hidden w-full text-sm lg:table">
            <thead className="bg-blush-50 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2">Sold</th>
                <th className="px-3 py-2">Item</th>
                <th className="px-3 py-2">Order</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Payment</th>
                <th className="px-3 py-2 text-right">Original</th>
                <th className="px-3 py-2 text-right">Discount</th>
                <th className="px-3 py-2 text-right">Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sales.items.map((s) => (
                <tr key={s.id}>
                  <td className="whitespace-nowrap px-3 py-2 text-muted">{muDateTime(s.soldAt)}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-10 w-8 shrink-0 overflow-hidden rounded bg-blush-50">{s.imageUrl && <img src={s.imageUrl} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0">
                        <p className="truncate">{s.title}</p>
                        <p className="truncate text-xs text-muted">{[s.categoryName, s.sizes, s.batchName].filter(Boolean).join(" · ")}</p>
                      </div>
                    </div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <Link href={`/admin/orders/${s.orderId}`} className="underline">{s.orderNumber}</Link>
                    {s.source === "OFFLINE" && <span className="ml-1 text-xs text-muted">offline</span>}
                  </td>
                  <td className="px-3 py-2">
                    {s.customerName}
                    <span className="block text-xs text-muted">{s.phone}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{PAYMENT_LABEL[s.paymentMethod]}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-muted">{formatRs(s.originalPrice)}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right text-muted">{s.discountAmount ? `−${formatRs(s.discountAmount)}` : "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{formatRs(s.finalPrice)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {sales.count > SALES_PAGE_LIMIT && (
        <p className="mt-2 text-sm text-muted">
          Showing the latest {SALES_PAGE_LIMIT} of {sales.count} sales. The totals and the CSV include all of them.
        </p>
      )}
    </div>
  );
}

function Stat({ label, value, hint, strong }: { label: string; value: string; hint?: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${strong ? "border-ink bg-ink text-white" : "border-line bg-white"}`}>
      <p className={`text-xs ${strong ? "text-white/70" : "text-muted"}`}>{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      {hint && <p className={`mt-0.5 text-xs ${strong ? "text-white/70" : "text-muted"}`}>{hint}</p>}
    </div>
  );
}
