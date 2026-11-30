import type { NextRequest } from "next/server";
import type { ShopLocale } from "@/server/services/shop";

/** Language for public API responses: ?locale=fr|en, else Accept-Language, else English. */
export function requestLocale(req: NextRequest): ShopLocale {
  const q = req.nextUrl.searchParams.get("locale");
  if (q === "fr" || q === "en") return q;
  const accept = req.headers.get("accept-language") ?? "";
  const first = accept.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("fr") ? "fr" : "en";
}
