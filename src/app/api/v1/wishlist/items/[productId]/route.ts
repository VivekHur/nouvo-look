import { assertSameOrigin } from "@/server/http/auth";
import { handler } from "@/server/http/handler";
import { wishlistResponse } from "@/server/http/wishlist-response";
import { findWishlist, removeFromWishlist, wishlistOwnerFromRequest } from "@/server/services/wishlist";

export const DELETE = handler<{ productId: string }>(async (req, { params }) => {
  assertSameOrigin(req);
  const w = await findWishlist(await wishlistOwnerFromRequest(req));
  if (w) await removeFromWishlist(w.id, (await params).productId);
  return wishlistResponse(req, w?.id ?? null);
});
