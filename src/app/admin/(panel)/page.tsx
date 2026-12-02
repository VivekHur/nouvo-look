import Link from "next/link";
import { prisma } from "@/server/db";
import { countProductsByStatus } from "@/server/services/products";
import { getSettings } from "@/server/services/settings";
import { formatRs } from "@/lib/money";
import { countNewOrders, listAdminOrders } from "@/server/services/admin-orders";
import { countOrdersWithUnreadForAdmin } from "@/server/services/chat";
import { monthByCategory, mostWished, salesSummary, slowMovers, SLOW_MOVER_DAYS } from "@/server/services/dashboard";
import { muDateTime, OrderStatusBadge } from "@/components/admin/order-labels";
import { LinkButton, Notice, PageHeader, STATUS_LABEL } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [counts, openOrders, settings, categoryCount, newOrders, recent, unreadChats, sales, byCategory, slow, wished] = await Promise.all([
    countProductsByStatus(),
    prisma.order.count({ where: { source: "WEBSITE", status: { in: ["PLACED", "PAID", "OUT_FOR_DELIVERY"] } } }),
    getSettings(),
    prisma.category.count(),
    countNewOrders(),
    listAdminOrders({ status: "OPEN", page: 1 }),
    countOrdersWithUnreadForAdmin(),
    salesSummary(),
    monthByCategory(),
    slowMovers(),
    mostWished(),
  ]);
  const topCategory = byCategory[0]?.revenue ?? 0;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        actions={
          <>
            <LinkButton variant="secondary" href="/admin/batches/new">
              + New batch
            </LinkButton>
            <LinkButton href="/admin/products/new">+ New product</LinkButton>
          </>
        }
      />

      <div className="space-y-2">
        {categoryCount === 0 && (
          <Notice>
            Start by adding <Link className="underline" href="/admin/categories">categories</Link>.
          </Notice>
        )}
        {!settings.paymentQrKey && (
          <Notice>
            Upload your payment QR code in <Link className="underline" href="/admin/settings">Settings</Link> so customers can pay by QR.
          </Notice>
        )}
      </div>

      {unreadChats > 0 && (
        <div className="mt-4">
          <Notice>
            💬 {unreadChats} order{unreadChats === 1 ? " has" : "s have"} unread customer messages. Look for the blue badge in{" "}
            <Link className="underline" href="/admin/orders?status=">Orders</Link>.
          </Notice>
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Link href="/admin/orders?status=NEW" className={`rounded-2xl border p-4 hover:shadow-sm ${newOrders ? "border-rose-300 bg-rose-50" : "border-line bg-white"}`}>
          <p className="text-sm text-muted">New orders</p>
          <p className="mt-1 text-2xl font-semibold">{newOrders}</p>
        </Link>
        <Link href="/admin/orders" className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
          <p className="text-sm text-muted">Orders to handle</p>
          <p className="mt-1 text-2xl font-semibold">{openOrders}</p>
        </Link>
      </div>

      <h2 className="mt-6 text-sm font-medium text-muted">Sales</h2>
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <SalesCard label="Today" href={`/admin/sales?from=${sales.periods.today}&to=${sales.periods.today}`} total={sales.today.total} items={sales.today.items} />
        <SalesCard label="This week" href={`/admin/sales?from=${sales.periods.weekStart}&to=${sales.periods.today}`} total={sales.week.total} items={sales.week.items} />
        <SalesCard label="This month" href="/admin/sales" total={sales.month.total} items={sales.month.items}>
          <p className="mt-1 text-xs text-muted">
            {sales.changePercent !== null && (
              <span className={`mr-1 font-semibold ${sales.changePercent >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                {sales.changePercent >= 0 ? "▲" : "▼"} {Math.abs(sales.changePercent)}%
              </span>
            )}
            {sales.changePercent !== null ? "vs the same days last month · " : ""}last month {formatRs(sales.lastMonth.total)}
          </p>
        </SalesCard>
      </div>

      {byCategory.length > 0 && (
        <>
          <h2 className="mt-6 text-sm font-medium text-muted">Sales by category this month</h2>
          <ul className="mt-2 space-y-2 rounded-2xl border border-line bg-white p-4">
            {byCategory.map((c) => (
              <li key={c.name} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[10rem_1fr_auto]">
                <span className="truncate">{c.name}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-blush-50" aria-hidden="true">
                  <span className="block h-full rounded-full bg-rose-600" style={{ width: `${topCategory ? Math.max(4, (c.revenue / topCategory) * 100) : 0}%` }} />
                </span>
                <span className="whitespace-nowrap text-right">
                  <span className="font-medium">{formatRs(c.revenue)}</span> <span className="text-xs text-muted">· {c.items}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {recent.items.length > 0 && (
        <>
          <h2 className="mt-6 text-sm font-medium text-muted">Orders to handle</h2>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
            {recent.items.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-3 p-3 hover:bg-blush-50">
                  <span className="min-w-0">
                    <span className="font-medium">{o.displayNumber}</span>{" "}
                    {o.isNew && <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">New</span>}{" "}
                    <span className="text-sm text-muted">{o.customerName} · {muDateTime(o.placedAt)}</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <OrderStatusBadge status={o.status} />
                    <span className="text-sm font-medium">{formatRs(o.total)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2 className="mt-6 text-sm font-medium text-muted">Products</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"] as const).map((s) => (
          <Link key={s} href={`/admin/products?status=${s}`} className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
            <p className="text-sm text-muted">{STATUS_LABEL[s]}</p>
            <p className="mt-1 text-2xl font-semibold">{counts[s] ?? 0}</p>
          </Link>
        ))}
      </div>

      {(wished.length > 0 || slow.total > 0) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {wished.length > 0 && (
            <section>
              <h2 className="text-sm font-medium text-muted">Most wished-for</h2>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                {wished.map((w) => (
                  <PieceRow key={w.id} id={w.id} title={w.title} thumbUrl={w.thumbUrl} price={w.pricing.finalPrice} note={`♥ ${w.saves} shopper${w.saves === 1 ? "" : "s"}`} />
                ))}
              </ul>
            </section>
          )}
          {slow.total > 0 && (
            <section>
              <h2 className="text-sm font-medium text-muted">
                Slow movers <span className="font-normal">· on sale over {SLOW_MOVER_DAYS} days ({slow.total})</span>
              </h2>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                {slow.items.map((p) => (
                  <PieceRow key={p.id} id={p.id} title={p.title} thumbUrl={p.thumbUrl} price={p.pricing.finalPrice} note={`${p.days} days${p.pricing.onSale ? " · on sale" : ""}`} />
                ))}
              </ul>
              <p className="mt-1.5 text-xs text-muted">Tip: a small discount often moves these. Open a piece to add one.</p>
            </section>
          )}
        </div>
      )}

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Stat label="Delivery fee" value={formatRs(settings.deliveryFee)} />
        <Stat label="Sold items visible for" value={`${settings.soldVisibleDays} day${settings.soldVisibleDays === 1 ? "" : "s"}`} />
      </div>

      <p className="mt-8 text-xs text-muted">
        Developer: <a className="underline" href="/api/docs" target="_blank">API documentation</a>
      </p>
    </div>
  );
}

function SalesCard({ label, href, total, items, children }: { label: string; href: string; total: number; items: number; children?: React.ReactNode }) {
  return (
    <Link href={href} className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{formatRs(total)}</p>
      <p className="text-xs text-muted">
        {items} item{items === 1 ? "" : "s"}
      </p>
      {children}
    </Link>
  );
}

function PieceRow({ id, title, thumbUrl, price, note }: { id: string; title: string; thumbUrl: string | null; price: number; note: string }) {
  return (
    <li>
      <Link href={`/admin/products/${id}`} className="flex items-center gap-3 p-2.5 hover:bg-blush-50">
        <span className="h-12 w-9 shrink-0 overflow-hidden rounded-md bg-blush-50">{thumbUrl && <img src={thumbUrl} alt="" className="h-full w-full object-cover" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{title || "Untitled"}</span>
          <span className="block text-xs text-muted">{note}</span>
        </span>
        <span className="text-sm font-medium">{formatRs(price)}</span>
      </Link>
    </li>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
