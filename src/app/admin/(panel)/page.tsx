import Link from "next/link";
import { prisma } from "@/server/db";
import { countProductsByStatus } from "@/server/services/products";
import { getSettings } from "@/server/services/settings";
import { formatRs } from "@/lib/money";
import { LinkButton, Notice, PageHeader, STATUS_LABEL } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [counts, openOrders, settings, categoryCount] = await Promise.all([
    countProductsByStatus(),
    prisma.order.count({ where: { source: "WEBSITE", status: { in: ["PLACED", "PAID", "OUT_FOR_DELIVERY"] } } }),
    getSettings(),
    prisma.category.count(),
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

      <h2 className="mt-6 text-sm font-medium text-muted">Products</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(["DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"] as const).map((s) => (
          <Link key={s} href={`/admin/products?status=${s}`} className="rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
            <p className="text-sm text-muted">{STATUS_LABEL[s]}</p>
            <p className="mt-1 text-2xl font-semibold">{counts[s] ?? 0}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Open website orders" value={String(openOrders)} hint="Order management arrives in phase 5" />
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
