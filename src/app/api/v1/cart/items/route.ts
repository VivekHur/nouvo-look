import { assertSameOrigin } from "@/server/http/auth";
import { cartResponse } from "@/server/http/cart-response";
import { handler, parseJson } from "@/server/http/handler";
import { CartItemInput } from "@/server/schemas/shop";
import { addToCart, cartOwnerFromRequest, getOrCreateCart } from "@/server/services/cart";

export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const { productId } = await parseJson(req, CartItemInput);
  const { cartId, newGuestToken } = await getOrCreateCart(await cartOwnerFromRequest(req));
  await addToCart(cartId, productId);
  return cartResponse(req, cartId, newGuestToken);
});
