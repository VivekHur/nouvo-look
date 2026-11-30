import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";
import { readUploadedFile } from "@/server/images";
import { createDraftFromPhoto } from "@/server/services/batches";

/** Bulk upload: send each photo in its own request; each becomes a draft product. */
export const POST = handler<{ id: string }>(async (req, { params }) => {
  await requireAdmin(req);
  const file = await readUploadedFile(req);
  return json(await createDraftFromPhoto((await params).id, file), { status: 201 });
});
