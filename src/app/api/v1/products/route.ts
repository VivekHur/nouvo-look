import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { listShopProducts, parseShopQuery } from "@/server/services/shop";

/** Public shop listing (same rules as the website). */
export const GET = handler(async (req) => {
  const filters = parseShopQuery(Object.fromEntries(req.nextUrl.searchParams));
  return json(await listShopProducts(filters, requestLocale(req)));
});
