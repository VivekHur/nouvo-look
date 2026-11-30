import { handler } from "@/server/http/handler";
import { cartResponse } from "@/server/http/cart-response";
import { cartOwnerFromRequest, findCart } from "@/server/services/cart";

/** The current cart (account cart, or guest cart from the cookie / X-Cart-Token). */
export const GET = handler(async (req) => {
  const cart = await findCart(await cartOwnerFromRequest(req));
  return cartResponse(req, cart?.id ?? null);
});
