import Link from "next/link";
import { listAdminProducts, countProductsByStatus } from "@/server/services/products";
import { listCategories } from "@/server/services/categories";
import { ProductListQuery } from "@/server/schemas/admin";
import { formatSizes } from "@/lib/sizes";
import { inputCls, LinkButton, PageHeader, PriceTag, StatusBadge, STATUS_LABEL, btn } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

const TABS = ["", "DRAFT", "AVAILABLE", "RESERVED", "SOLD", "HIDDEN"] as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const parsed = ProductListQuery.safeParse({ ...sp, status: sp.status || undefined, categoryId: sp.categoryId || undefined, q: sp.q || undefined });
  const query = parsed.success ? parsed.data : ProductListQuery.parse({});
  const [result, counts, categories] = await Promise.all([
    listAdminProducts(query),
    countProductsByStatus(),
    listCategories(),
  ]);
  const totalAll = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const pages = Math.max(1, Math.ceil(result.total / result.pageSize));

  const href = (over: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { status: query.status, q: query.q, categoryId: query.categoryId, batchId: query.batchId, page: undefined, ...over };
    for (const [k, v] of Object.entries(merged)) {
      if (v === undefined || v === "" || (k === "page" && Number(v) === 1)) continue;
      params.set(k, String(v));
    }
    const s = params.toString();
    return `/admin/products${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <PageHeader
        title="Products"
        actions={<LinkButton href="/admin/products/new">+ New product</LinkButton>}
      />

      <div className="-mx-4 mb-4 flex gap-1 overflow-x-auto px-4">
        {TABS.map((t) => {
          const active = (query.status ?? "") === t;
          const n = t ? (counts[t] ?? 0) : totalAll;
          return (
            <Link
              key={t || "all"}
              href={href({ status: t || undefined })}
              className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${active ? "bg-ink text-white" : "bg-white text-muted hover:text-ink"}`}
            >
              {t ? STATUS_LABEL[t] : "All"} <span className="opacity-70">{n}</span>
            </Link>
          );
        })}
      </div>

      <form className="mb-4 grid gap-2 sm:grid-cols-[minmax(0,320px)_220px_auto] sm:justify-start" action="/admin/products">
        {query.status && <input type="hidden" name="status" value={query.status} />}
        {query.batchId && <input type="hidden" name="batchId" value={query.batchId} />}
        <input name="q" defaultValue={query.q} placeholder="Search title or brand" className={inputCls} />
        <select name="categoryId" defaultValue={query.categoryId ?? ""} className={inputCls}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nameEn}
            </option>
          ))}
        </select>
        <button className={`${btn.secondary} justify-self-start`}>Filter</button>
      </form>

      {result.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">
          No products here yet.
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {result.items.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/products/${p.id}`} className="block overflow-hidden rounded-2xl border border-line bg-white hover:shadow-sm">
                <div className="relative aspect-[3/4] bg-blush-50">
                  {p.images[0] && <img src={p.images[0].thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />}
                  <span className="absolute left-2 top-2">
                    <StatusBadge status={p.status} />
                  </span>
                </div>
                <div className="p-3 text-sm">
                  <p className="truncate font-medium">{p.titleEn || <span className="italic text-muted">Untitled</span>}</p>
                  <p className="truncate text-xs text-muted">
                    {[p.category?.nameEn, formatSizes(p.letterSizes), formatSizes(p.euSizes)].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <p className="mt-1">{p.price > 0 ? <PriceTag pricing={p.pricing} /> : <span className="text-muted">No price</span>}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="mt-6 flex items-center justify-center gap-3 text-sm">
          {query.page > 1 && <Link className={btn.secondary} href={href({ page: query.page - 1 })}>← Previous</Link>}
          <span className="text-muted">
            Page {query.page} of {pages}
          </span>
          {query.page < pages && <Link className={btn.secondary} href={href({ page: query.page + 1 })}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
