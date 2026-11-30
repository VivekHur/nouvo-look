import { requireAdmin } from "@/server/http/auth";
import { handler } from "@/server/http/handler";
import { salesCsv, SalesQuery, withDefaultPeriod } from "@/server/services/sales";

/** CSV download of the sales matching the filters (one row per item). */
export const GET = handler(async (req) => {
  await requireAdmin(req);
  const filters = withDefaultPeriod(SalesQuery.parse(Object.fromEntries(req.nextUrl.searchParams)));
  return new Response(await salesCsv(filters), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="nouvo-look-sales-${filters.from}-to-${filters.to}.csv"`,
      "cache-control": "no-store",
    },
  });
});
