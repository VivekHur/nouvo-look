"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, errorMessage } from "@/lib/admin-api";
import { PhotoTile } from "./LocalPhotoPicker";
import { Card } from "./ui";

type Img = { id: string; thumbUrl: string };

/** Photos of an existing product: changes are saved immediately. */
export function PhotoManager({ productId, images }: { productId: string; images: Img[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    const list = Array.from(files);
    const failed: string[] = [];
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try {
        await api(`/api/v1/admin/products/${productId}/images`, { file: list[i] });
      } catch (e) {
        failed.push(`${list[i].name}: ${errorMessage(e)}`);
      }
    }
    setErrors(failed);
    setBusy(null);
    router.refresh();
  }

  async function run(label: string, fn: () => Promise<unknown>) {
    setBusy(label);
    setErrors([]);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setErrors([errorMessage(e)]);
    } finally {
      setBusy(null);
    }
  }

  const move = (i: number, dir: -1 | 1) => {
    const ids = images.map((x) => x.id);
    [ids[i], ids[i + dir]] = [ids[i + dir], ids[i]];
    run("Saving order…", () => api(`/api/v1/admin/products/${productId}/images`, { method: "PUT", body: { imageIds: ids } }));
  };

  return (
    <Card title="Photos" actions={<span className="text-xs text-muted">{busy ?? "The first photo is the main one"}</span>}>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {images.map((img, i) => (
          <PhotoTile
            key={img.id}
            url={img.thumbUrl}
            main={i === 0}
            disabled={!!busy}
            onLeft={i > 0 ? () => move(i, -1) : undefined}
            onRight={i < images.length - 1 ? () => move(i, 1) : undefined}
            onRemove={() => {
              if (confirm("Delete this photo?")) {
                run("Deleting…", () => api(`/api/v1/admin/products/${productId}/images/${img.id}`, { method: "DELETE" }));
              }
            }}
          />
        ))}
        {images.length < 12 && (
          <button
            type="button"
            disabled={!!busy}
            onClick={() => input.current?.click()}
            className="flex aspect-[3/4] flex-col items-center justify-center rounded-xl border-2 border-dashed border-blush-200 text-sm text-muted hover:border-rose-600 hover:text-ink disabled:opacity-50"
          >
            <span className="text-2xl">+</span>
            Add photos
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
        multiple
        hidden
        onChange={(e) => {
          upload(e.target.files);
          e.target.value = "";
        }}
      />
      {errors.length > 0 && (
        <ul className="mt-2 text-sm text-red-700">
          {errors.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
    </Card>
  );
}
