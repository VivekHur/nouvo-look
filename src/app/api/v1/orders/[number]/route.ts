import { getAuth } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { getCustomerOrder } from "@/server/services/orders";

/** One order: for its logged-in owner, or with the private token (X-Order-Token header). */
export const GET = handler<{ number: string }>(async (req, { params }) => {
  const auth = await getAuth(req);
  const order = await getCustomerOrder(
    Number((await params).number),
    { userId: auth?.sub, token: req.headers.get("x-order-token") },
    requestLocale(req),
  );
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
  return json(order);
});
