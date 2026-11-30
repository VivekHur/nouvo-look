import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";
import { countNewOrders } from "@/server/services/admin-orders";
import { countOrdersWithUnreadForAdmin } from "@/server/services/chat";

/** Counts for the admin menu badge (polled every ~20 s). */
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const [newOrders, unreadChats] = await Promise.all([countNewOrders(), countOrdersWithUnreadForAdmin()]);
  return json({ newOrders, unreadChats });
});
