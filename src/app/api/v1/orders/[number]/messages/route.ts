import type { NextRequest } from "next/server";
import { assertSameOrigin, getAuth } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { clientIp, handler, json, parseJson } from "@/server/http/handler";
import { chatLimiter } from "@/server/rate-limit";
import { MessageInput, MessagesQuery, postMessage, readMessages } from "@/server/services/chat";
import { findAccessibleOrder } from "@/server/services/orders";

type P = { number: string };

/** The customer's order (logged-in owner, or X-Order-Token), else 404. */
async function customerOrder(req: NextRequest, number: string) {
  const auth = await getAuth(req);
  const order = await findAccessibleOrder(Number(number), { userId: auth?.sub, token: req.headers.get("x-order-token") });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
  return order;
}

/** Chat messages (oldest first). Use `since` to poll for new ones. Marks them read for the customer. */
export const GET = handler<P>(async (req, { params }) => {
  const order = await customerOrder(req, (await params).number);
  const { since } = MessagesQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json({ messages: await readMessages(order.id, "CUSTOMER", since) });
});

export const POST = handler<P>(async (req, { params }) => {
  assertSameOrigin(req);
  const order = await customerOrder(req, (await params).number);
  const limit = chatLimiter.hit(`${clientIp(req)}|${order.id}`);
  if (!limit.allowed) {
    throw new ApiError(429, "RATE_LIMITED", "You're sending messages too quickly. Please wait a moment.", undefined, {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  const { body } = await parseJson(req, MessageInput);
  return json(await postMessage(order.id, "CUSTOMER", body), { status: 201 });
});
