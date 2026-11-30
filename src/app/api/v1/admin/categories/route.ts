import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { CategoryInput } from "@/server/schemas/admin";
import { createCategory, listCategories } from "@/server/services/categories";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  return json({ items: await listCategories() });
});

export const POST = handler(async (req) => {
  await requireAdmin(req);
  return json(await createCategory(await parseJson(req, CategoryInput)), { status: 201 });
});
