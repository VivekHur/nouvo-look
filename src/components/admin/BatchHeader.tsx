"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/admin-api";
import { BatchForm, type BatchValues } from "./BatchForm";
import { Button, Card, LinkButton } from "./ui";
import type { CategoryOption } from "./ProductForm";

/** Batch defaults summary, with edit and delete. */
export function BatchHeader({ batch, summary, categories }: { batch: BatchValues & { id: string }; summary: string[]; categories: CategoryOption[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return (
      <Card title="Edit batch">
        <BatchForm initial={batch} categories={categories} onDone={() => setEditing(false)} />
      </Card>
    );
  }

  return (
    <Card
      title="Defaults for new items"
      actions={
        <div className="flex flex-wrap gap-2">
          <LinkButton variant="secondary" href={`/admin/products/new?batchId=${batch.id}`}>
            + Add one item manually
          </LinkButton>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            Edit batch
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (!confirm("Delete this batch? Its items are kept, they just won't belong to a batch any more.")) return;
              try {
                await api(`/api/v1/admin/batches/${batch.id}`, { method: "DELETE" });
                router.push("/admin/batches");
                router.refresh();
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          >
            Delete batch
          </Button>
        </div>
      }
    >
      {summary.length ? (
        <ul className="flex flex-wrap gap-2 text-sm">
          {summary.map((s) => (
            <li key={s} className="rounded-full bg-blush-50 px-3 py-1">
              {s}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No defaults set.</p>
      )}
      {batch.notes && <p className="mt-3 text-sm text-muted">{batch.notes}</p>}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </Card>
  );
}
