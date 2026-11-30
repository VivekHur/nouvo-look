import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { ProductInput, ProductListQuery } from "@/server/schemas/admin";
import { createProduct, listAdminProducts } from "@/server/services/products";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  const query = ProductListQuery.parse(Object.fromEntries(req.nextUrl.searchParams));
  return json(await listAdminProducts(query));
});

export const POST = handler(async (req) => {
  await requireAdmin(req);
  return json(await createProduct(await parseJson(req, ProductInput)), { status: 201 });
});
