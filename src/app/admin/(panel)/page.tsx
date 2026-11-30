import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

export default async function AdminDashboard() {
  const [products, openOrders] = await Promise.all([
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.order.count({ where: { status: { in: ["PLACED", "PAID", "OUT_FOR_DELIVERY"] } } }),
  ]);

  return (
    <div>
      <h1 className="font-display text-3xl font-medium">Dashboard</h1>
      <p className="mt-1 text-sm text-muted">Products, orders and settings will appear here in the next phases.</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Stat label="Products" value={products} />
        <Stat label="Open orders" value={openOrders} />
      </div>
      <div className="mt-8 rounded-2xl border border-line bg-white p-5 text-sm">
        <p className="font-medium">Developer links</p>
        <ul className="mt-2 list-inside list-disc text-muted">
          <li>
            <a className="text-rose-700 underline" href="/api/docs" target="_blank">
              API documentation
            </a>
          </li>
        </ul>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
    </div>
  );
}
