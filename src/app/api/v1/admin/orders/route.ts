import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";
import { AdminOrderListQuery, countNewOrders, countOrdersByStatus, listAdminOrders } from "@/server/services/admin-orders";

/** Website orders, unopened ones first. Filters: status (or OPEN / NEW), q (number, name, phone, email). */
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const query = AdminOrderListQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  const [list, counts, newCount] = await Promise.all([listAdminOrders(query), countOrdersByStatus(), countNewOrders()]);
  return json({ ...list, counts: { ...counts, NEW: newCount } });
});
