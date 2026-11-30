"use client";

import { useRef, useState } from "react";

export type LocalPhoto = { id: string; file: File; url: string };

const MAX_BYTES = 15 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif";

/** Pick photos before the product exists; they're uploaded after saving. */
export function LocalPhotoPicker({ photos, onChange }: { photos: LocalPhoto[]; onChange: (p: LocalPhoto[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string[]>([]);


  function add(files: FileList | null) {
    if (!files) return;
    const bad: string[] = [];
    const next = [...photos];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith("image/")) bad.push(`${file.name}: not an image`);
      else if (file.size > MAX_BYTES) bad.push(`${file.name}: larger than 15 MB`);
      else next.push({ id: crypto.randomUUID(), file, url: URL.createObjectURL(file) });
    }
    setRejected(bad);
    onChange(next.slice(0, 12));
  }

  const move = (i: number, dir: -1 | 1) => {
    const next = [...photos];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  };

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {photos.map((p, i) => (
          <PhotoTile
            key={p.id}
            url={p.url}
            main={i === 0}
            onLeft={i > 0 ? () => move(i, -1) : undefined}
            onRight={i < photos.length - 1 ? () => move(i, 1) : undefined}
            onRemove={() => {
              URL.revokeObjectURL(p.url);
              onChange(photos.filter((x) => x.id !== p.id));
            }}
          />
        ))}
        {photos.length < 12 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="flex aspect-[3/4] flex-col items-center justify-center rounded-xl border-2 border-dashed border-blush-200 text-sm text-muted hover:border-rose-600 hover:text-ink"
          >
            <span className="text-2xl">+</span>
            Add photos
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />
      {rejected.length > 0 && (
        <ul className="mt-2 text-sm text-red-700">
          {rejected.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-xs text-muted">JPEG, PNG or WebP, up to 15 MB each, max 12 photos.</p>
    </div>
  );
}

export function PhotoTile({
  url,
  main,
  onLeft,
  onRight,
  onRemove,
  disabled,
}: {
  url: string;
  main: boolean;
  onLeft?: () => void;
  onRight?: () => void;
  onRemove: () => void;
  disabled?: boolean;
}) {
  const small = "rounded-full bg-white/90 px-2 py-0.5 text-xs shadow hover:bg-white disabled:opacity-40";
  return (
    <div className="relative aspect-[3/4] overflow-hidden rounded-xl bg-blush-50">
      <img src={url} alt="" className="h-full w-full object-cover" />
      {main && <span className="absolute left-1.5 top-1.5 rounded-full bg-ink px-2 py-0.5 text-xs text-white">Main</span>}
      <button type="button" aria-label="Remove photo" onClick={onRemove} disabled={disabled} className={`absolute right-1.5 top-1.5 ${small}`}>
        ✕
      </button>
      <div className="absolute inset-x-1.5 bottom-1.5 flex justify-between">
        <button type="button" aria-label="Move left" onClick={onLeft} disabled={!onLeft || disabled} className={small}>
          ←
        </button>
        <button type="button" aria-label="Move right" onClick={onRight} disabled={!onRight || disabled} className={small}>
          →
        </button>
      </div>
    </div>
  );
}
