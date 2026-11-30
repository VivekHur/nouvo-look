import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { BatchInput } from "@/server/schemas/admin";
import { deleteBatch, getBatch, updateBatch } from "@/server/services/batches";

type P = { id: string };

export const GET = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await getBatch((await params).id));
});

export const PUT = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await updateBatch((await params).id, await parseJson(req, BatchInput)));
});

export const DELETE = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  await deleteBatch((await params).id);
  return new Response(null, { status: 204 });
});
