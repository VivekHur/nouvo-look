import { assertSameOrigin } from "@/server/http/auth";
import { handler, parseJson } from "@/server/http/handler";
import { wishlistResponse } from "@/server/http/wishlist-response";
import { WishlistItemInput } from "@/server/schemas/shop";
import { addToWishlist, getOrCreateWishlist, wishlistOwnerFromRequest } from "@/server/services/wishlist";

export const POST = handler(async (req) => {
  assertSameOrigin(req);
  const { productId } = await parseJson(req, WishlistItemInput);
  const { wishlistId, newGuestToken } = await getOrCreateWishlist(await wishlistOwnerFromRequest(req));
  await addToWishlist(wishlistId, productId);
  return wishlistResponse(req, wishlistId, newGuestToken);
});
