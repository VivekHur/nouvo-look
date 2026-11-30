import { prisma } from "@/server/db";
import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  const [products, openOrders] = await Promise.all([
    prisma.product.count({ where: { deletedAt: null } }),
    prisma.order.count({ where: { status: { in: ["PLACED", "PAID", "OUT_FOR_DELIVERY"] } } }),
  ]);
  return json({ products, openOrders });
});
