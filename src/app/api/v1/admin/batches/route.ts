import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { BatchInput } from "@/server/schemas/admin";
import { createBatch, listBatches } from "@/server/services/batches";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  return json({ items: await listBatches() });
});

export const POST = handler(async (req) => {
  await requireAdmin(req);
  return json(await createBatch(await parseJson(req, BatchInput)), { status: 201 });
});
