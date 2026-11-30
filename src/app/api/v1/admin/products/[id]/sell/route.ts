import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { SellInput } from "@/server/schemas/admin";
import { sellProduct } from "@/server/services/inventory";

export const POST = handler<{ id: string }>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await sellProduct((await params).id, await parseJson(req, SellInput)));
});
