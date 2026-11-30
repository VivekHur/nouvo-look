import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { readUploadedFile } from "@/server/images";
import { ImageOrderInput } from "@/server/schemas/admin";
import { addProductPhoto, reorderProductPhotos } from "@/server/services/products";

type P = { id: string };

/** Upload one photo (multipart/form-data, field "file"). */
export const POST = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const file = await readUploadedFile(req);
  return json(await addProductPhoto((await params).id, file), { status: 201 });
});

/** Reorder photos; the first is the main photo. */
export const PUT = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const { imageIds } = await parseJson(req, ImageOrderInput);
  return json({ images: await reorderProductPhotos((await params).id, imageIds) });
});
