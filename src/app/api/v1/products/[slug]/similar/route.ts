import { ApiError } from "@/server/http/errors";
import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { getShopProduct, similarProducts } from "@/server/services/shop";

/** "You may also like": up to 8 available pieces like this one. */
export const GET = handler<{ slug: string }>(async (req, { params }) => {
  const locale = requestLocale(req);
  const product = await getShopProduct((await params).slug, locale);
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found");
  return json({ items: await similarProducts(product, locale) });
});
