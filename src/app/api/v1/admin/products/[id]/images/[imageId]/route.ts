import { requireAdmin } from "@/server/http/auth";
import { handler } from "@/server/http/handler";
import { deleteProductPhoto } from "@/server/services/products";

export const DELETE = handler<{ id: string; imageId: string }>(async (req, { params }) => {
  await requireAdmin(req);
  const { id, imageId } = await params;
  await deleteProductPhoto(id, imageId);
  return new Response(null, { status: 204 });
});
