import { handler } from "@/server/http/handler";
import { wishlistResponse } from "@/server/http/wishlist-response";
import { findWishlist, wishlistOwnerFromRequest } from "@/server/services/wishlist";

/** Saved pieces (customer account, or guest list from the cookie / X-Wishlist-Token). */
export const GET = handler(async (req) => {
  const w = await findWishlist(await wishlistOwnerFromRequest(req));
  return wishlistResponse(req, w?.id ?? null);
});
