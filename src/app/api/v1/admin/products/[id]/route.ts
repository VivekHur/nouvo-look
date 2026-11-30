import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { ProductPatch } from "@/server/schemas/admin";
import { deleteProduct, getAdminProduct, updateProduct } from "@/server/services/products";

type P = { id: string };

export const GET = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await getAdminProduct((await params).id));
});

export const PATCH = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await updateProduct((await params).id, await parseJson(req, ProductPatch)));
});

export const DELETE = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  await deleteProduct((await params).id);
  return new Response(null, { status: 204 });
});
