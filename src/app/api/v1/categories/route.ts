import { handler, json } from "@/server/http/handler";
import { requestLocale } from "@/server/http/locale";
import { listShopCategories } from "@/server/services/shop";

export const GET = handler(async (req) => json({ items: await listShopCategories(requestLocale(req)) }));
