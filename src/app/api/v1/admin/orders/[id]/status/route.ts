import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { OrderStatusInput, setOrderStatus } from "@/server/services/admin-orders";

export const POST = handler<{ id: string }>(async (req, { params }) => {
  await requireAdmin(req);
  const { status } = await parseJson(req, OrderStatusInput);
  return json(await setOrderStatus((await params).id, status));
});
