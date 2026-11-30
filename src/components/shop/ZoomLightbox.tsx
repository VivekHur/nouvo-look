"use client";

import { useState } from "react";
import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import "yet-another-react-lightbox/styles.css";

type Img = { url: string; width: number; height: number };

/** Full-screen photo viewer with pinch / double-tap zoom. */
export default function ZoomLightbox({ images, index, onClose }: { images: Img[]; index: number; onClose: (lastIndex: number) => void }) {
  const [current, setCurrent] = useState(index);
  return (
    <Lightbox
      open
      index={index}
      close={() => onClose(current)}
      on={{ view: ({ index: i }) => setCurrent(i) }}
      slides={images.map((i) => ({ src: i.url, width: i.width, height: i.height }))}
      plugins={[Zoom]}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      carousel={{ finite: images.length <= 1 }}
      controller={{ closeOnBackdropClick: true, closeOnPullDown: true }}
      render={images.length <= 1 ? { buttonPrev: () => null, buttonNext: () => null } : undefined}
      styles={{ container: { backgroundColor: "#ffffff" }, button: { color: "#2b2326", filter: "none" } }}
    />
  );
}
