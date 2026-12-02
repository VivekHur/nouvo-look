import { NextResponse } from "next/server";
import { getAuth, assertSameOrigin, requireUser } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { clientIp, handler, json, parseJson } from "@/server/http/handler";
import { orderLimiter } from "@/server/rate-limit";
import { CheckoutInput } from "@/server/schemas/shop";
import { cartOwnerFromRequest } from "@/server/services/cart";
import { listCustomerOrders, placeOrder } from "@/server/services/orders";
import { orderLink, sendOrderConfirmation } from "@/server/email/order-confirmation";
import { sendNewOrderAlert } from "@/server/email/new-order-admin";
import { formatOrderNumber } from "@/lib/money";

/** Place an order from the cart. Guests get a private access token for their order page. */
export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const limit = orderLimiter.hit(clientIp(req));
  if (!limit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "Too many orders from this connection. Please try again later.", undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  const input = await parseJson(req, CheckoutInput);
  const auth = await getAuth(req);
  const { order, accessToken } = await placeOrder(await cartOwnerFromRequest(req), input, auth?.sub ?? null);

  // The order stands even if the email fails; the customer still sees the confirmation page.
  try {
    await sendOrderConfirmation(order.id, accessToken);
  } catch (e) {
    console.error(`[email] Order confirmation for ${formatOrderNumber(order.number)} failed`, e);
  }
  try {
    await sendNewOrderAlert(order.id);
  } catch (e) {
    console.error(`[email] New order alert for ${formatOrderNumber(order.number)} failed`, e);
  }

  return NextResponse.json(
    {
      number: order.number,
      displayNumber: formatOrderNumber(order.number),
      status: order.status,
      total: order.total,
      accessToken,
      orderUrl: orderLink(input.locale, order.number, accessToken),
    },
    { status: 201 },
  );
});

/** The logged-in customer's orders. */
export const GET = handler(async (req) => {
  const auth = await requireUser(req);
  return json({ items: await listCustomerOrders(auth.sub) });
});
