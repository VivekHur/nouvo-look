import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { getAdminOrder, OrderNotesInput, setOrderNotes } from "@/server/services/admin-orders";

type P = { id: string };

/** Order details (marks the order as seen). */
export const GET = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  return json(await getAdminOrder((await params).id));
});

/** Private notes about the order. */
export const PATCH = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const { adminNotes } = await parseJson(req, OrderNotesInput);
  return json(await setOrderNotes((await params).id, adminNotes));
});
