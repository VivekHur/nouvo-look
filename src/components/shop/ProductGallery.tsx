"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";

// The zoom lightbox is only loaded when a photo is tapped (keeps the page light).
const ZoomLightbox = dynamic(() => import("./ZoomLightbox"), { ssr: false });

type Img = { url: string; thumbUrl: string; width: number; height: number };

/** Swipeable photos (scroll-snap) with dots/thumbnails; tap to open a zoomable lightbox. */
export function ProductGallery({ images, alt, photoLabel, zoomHint }: { images: Img[]; alt: string; photoLabel: string; zoomHint: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [zoomAt, setZoomAt] = useState<number | null>(null);

  const goTo = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  if (!images.length) return <div className="aspect-[3/4] rounded-2xl bg-blush-50" />;

  return (
    <div>
      <div className="relative">
        <div
          ref={track}
          onScroll={(e) => {
            const el = e.currentTarget;
            setIndex(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl bg-blush-50 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((img, i) => (
            <button
              key={img.url}
              type="button"
              onClick={() => setZoomAt(i)}
              aria-label={`${photoLabel.replace("{index}", String(i + 1)).replace("{total}", String(images.length))}. ${zoomHint}`}
              className="relative aspect-[3/4] w-full shrink-0 snap-center cursor-zoom-in"
            >
              <img
                src={img.url}
                srcSet={`${img.thumbUrl} 600w, ${img.url} 1600w`}
                sizes="(min-width: 768px) 50vw, 100vw"
                alt={i === 0 ? alt : ""}
                width={img.width}
                height={img.height}
                loading={i === 0 ? "eager" : "lazy"}
                fetchPriority={i === 0 ? "high" : "auto"}
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
        {images.length > 1 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden">
            {images.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-5 bg-white" : "w-1.5 bg-white/60"}`} />
            ))}
          </div>
        )}
      </div>

      {images.length > 1 && (
        <div className="mt-3 hidden gap-2 md:flex">
          {images.map((img, i) => (
            <button
              key={img.thumbUrl}
              type="button"
              onClick={() => goTo(i)}
              aria-label={photoLabel.replace("{index}", String(i + 1)).replace("{total}", String(images.length))}
              aria-current={i === index}
              className={`h-20 w-16 overflow-hidden rounded-lg ring-offset-2 transition ${i === index ? "ring-2 ring-ink" : "opacity-70 hover:opacity-100"}`}
            >
              <img src={img.thumbUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {zoomAt !== null && (
        <ZoomLightbox
          images={images}
          index={zoomAt}
          onClose={(last) => {
            setZoomAt(null);
            if (last !== index) goTo(last);
          }}
        />
      )}
    </div>
  );
}
