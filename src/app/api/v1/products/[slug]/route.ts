import { ApiError } from "@/server/http/errors";
import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { getShopProduct } from "@/server/services/shop";

export const GET = handler<{ slug: string }>(async (req, { params }) => {
  const product = await getShopProduct((await params).slug, requestLocale(req));
  if (!product) throw new ApiError(404, "NOT_FOUND", "Product not found");
  return json(product);
});
