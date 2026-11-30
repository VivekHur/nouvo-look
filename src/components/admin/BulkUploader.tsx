"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, errorMessage } from "@/lib/admin-api";
import { Card } from "./ui";

type Row = { name: string; state: "waiting" | "uploading" | "done" | "error"; message?: string };
const PARALLEL = 2;

/** Bulk upload: every photo becomes its own draft product with the batch defaults. */
export function BulkUploader({ batchId }: { batchId: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [dragging, setDragging] = useState(false);
  const running = rows.some((r) => r.state === "waiting" || r.state === "uploading");

  async function start(files: File[]) {
    const images = files.filter((f) => f.type.startsWith("image/") || /\.(heic|heif)$/i.test(f.name));
    if (!images.length) return;
    const offset = rows.length;
    setRows((r) => [...r, ...images.map((f) => ({ name: f.name, state: "waiting" as const }))]);
    const update = (i: number, row: Partial<Row>) =>
      setRows((r) => r.map((x, j) => (j === offset + i ? { ...x, ...row } : x)));

    let next = 0;
    const worker = async () => {
      while (next < images.length) {
        const i = next++;
        update(i, { state: "uploading" });
        try {
          await api(`/api/v1/admin/batches/${batchId}/photos`, { file: images[i] });
          update(i, { state: "done" });
        } catch (e) {
          update(i, { state: "error", message: errorMessage(e) });
        }
      }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    router.refresh();
  }

  const done = rows.filter((r) => r.state === "done").length;
  const failed = rows.filter((r) => r.state === "error");

  return (
    <Card title="Bulk upload photos">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          start(Array.from(e.dataTransfer.files));
        }}
        className={`rounded-xl border-2 border-dashed p-6 text-center ${dragging ? "border-rose-600 bg-blush-50" : "border-blush-200"}`}
      >
        <p className="text-sm">Each photo becomes a separate draft item with this batch's defaults.</p>
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="mt-3 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-white hover:bg-rose-700"
        >
          Choose photos
        </button>
        <p className="mt-2 hidden text-xs text-muted sm:block">…or drag and drop them here</p>
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
          multiple
          hidden
          onChange={(e) => {
            start(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>

      {rows.length > 0 && (
        <div className="mt-3 text-sm">
          <p>
            {running ? "Uploading… " : ""}
            {done} of {rows.length} uploaded
            {failed.length > 0 && <span className="text-red-700"> · {failed.length} failed</span>}
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blush-100">
            <div className="h-full bg-rose-600 transition-all" style={{ width: `${((done + failed.length) / rows.length) * 100}%` }} />
          </div>
          {failed.length > 0 && (
            <ul className="mt-2 text-red-700">
              {failed.map((r, i) => (
                <li key={i}>
                  {r.name}: {r.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
