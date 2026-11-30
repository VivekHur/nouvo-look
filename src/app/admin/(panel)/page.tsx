import Link from "next/link";
import { prisma } from "@/server/db";
import { countProductsByStatus } from "@/server/services/products";
import { getSettings } from "@/server/services/settings";
import { formatRs } from "@/lib/money";
import { countNewOrders, listAdminOrders } from "@/server/services/admin-orders";
import { countOrdersWithUnreadForAdmin } from "@/server/services/chat";
import { listSales, withDefaultPeriod } from "@/server/services/sales";
import { muDateTime, OrderStatusBadge } from "@/components/admin/order-labels";
import { LinkButton, Notice, PageHeader, STATUS_LABEL } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [counts, openOrders, settings, categoryCount, newOrders, recent, month, unreadChats] = await Promise.all([
    countProductsByStatus(),
    prisma.order.count({ where: { source: "WEBSITE", status: { in: ["PLACED", "PAID", "OUT_FOR_DELIVERY"] } } }),
    getSettings(),
    prisma.category.count(),
    countNewOrders(),
    listAdminOrders({ status: "OPEN", page: 1 }),
    listSales(withDefaultPeriod({})),
    countOrdersWithUnreadForAdmin(),
  ]);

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

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/orders?status=NEW" className={`rounded-2xl border p-4 hover:shadow-sm ${newOrders ? "border-rose-300 bg-rose-50" : "border-line bg-white"}`}>
          <p className="text-sm text-muted">New orders</p>
          <p className="mt-1 text-2xl font-semibold">{newOrders}</p>
        </Link>
        <Link href="/admin/orders" className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
          <p className="text-sm text-muted">Orders to handle</p>
          <p className="mt-1 text-2xl font-semibold">{openOrders}</p>
        </Link>
        <Link href="/admin/sales" className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
          <p className="text-sm text-muted">Sales this month</p>
          <p className="mt-1 text-2xl font-semibold">{formatRs(month.totals.total)}</p>
          <p className="text-xs text-muted">{month.totals.itemsSold} item{month.totals.itemsSold === 1 ? "" : "s"}</p>
        </Link>
      </div>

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

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
