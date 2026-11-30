import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { ProductActionInput } from "@/server/schemas/admin";
import { hideProduct, publishProduct, releaseProduct } from "@/server/services/inventory";

export const POST = handler<{ id: string }>(async (req, { params }) => {
  await requireAdmin(req);
  const id = (await params).id;
  const { action } = await parseJson(req, ProductActionInput);
  const run = { publish: publishProduct, unhide: publishProduct, hide: hideProduct, release: releaseProduct }[action];
  return json(await run(id));
});
