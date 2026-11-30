import Link from "next/link";
import { listBatches } from "@/server/services/batches";
import { LinkButton, PageHeader, STATUS_LABEL } from "@/components/admin/ui";

export const dynamic = "force-dynamic";

export default async function BatchesPage() {
  const batches = await listBatches();
  return (
    <div>
      <PageHeader
        title="Batches"
        subtitle="Group items you upload together, with default values that pre-fill each item."
        actions={<LinkButton href="/admin/batches/new">+ New batch</LinkButton>}
      />
      {batches.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-muted">No batches yet.</div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {batches.map((b) => (
            <li key={b.id}>
              <Link href={`/admin/batches/${b.id}`} className="block rounded-2xl border border-line bg-white p-4 hover:shadow-sm">
                <p className="font-medium">{b.name}</p>
                <p className="text-xs text-muted">Created {b.createdAt.toLocaleDateString("en-GB", { timeZone: "Indian/Mauritius" })}</p>
                <p className="mt-2 text-sm">
                  {b.total} item{b.total === 1 ? "" : "s"}
                  {Object.entries(b.counts).length > 0 && (
                    <span className="text-muted">
                      {" · "}
                      {Object.entries(b.counts)
                        .map(([s, n]) => `${n} ${STATUS_LABEL[s]?.toLowerCase() ?? s}`)
                        .join(", ")}
                    </span>
                  )}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
