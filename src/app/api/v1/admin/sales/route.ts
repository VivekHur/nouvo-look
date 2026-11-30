import { requireAdmin } from "@/server/http/auth";
import { handler, json } from "@/server/http/handler";
import { listSales, SalesQuery, withDefaultPeriod } from "@/server/services/sales";

/** Sales history with totals. Defaults to the current month. */
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const filters = withDefaultPeriod(SalesQuery.parse(Object.fromEntries(req.nextUrl.searchParams)));
  return json({ filters, ...(await listSales(filters)) });
});
