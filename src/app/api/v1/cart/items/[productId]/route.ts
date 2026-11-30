import { assertSameOrigin } from "@/server/http/auth";
import { cartResponse } from "@/server/http/cart-response";
import { handler } from "@/server/http/handler";
import { cartOwnerFromRequest, findCart, removeFromCart } from "@/server/services/cart";

export const DELETE = handler<{ productId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const cart = await findCart(await cartOwnerFromRequest(req));
  if (cart) await removeFromCart(cart.id, (await params).productId);
  return cartResponse(req, cart?.id ?? null);
});
