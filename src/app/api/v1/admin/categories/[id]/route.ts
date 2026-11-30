import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { CategoryPatch } from "@/server/schemas/admin";
import { deleteCategory, updateCategory } from "@/server/services/categories";

type P = { id: string };

export const PATCH = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await updateCategory((await params).id, await parseJson(req, CategoryPatch)));
});

export const DELETE = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  await deleteCategory((await params).id);
  return new Response(null, { status: 204 });
});
