"use client";

import dynamic from "next/dynamic";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-[220px] animate-pulse rounded-2xl bg-blush-50" />,
});

/** Read-only map with the delivery pin. */
export function OrderMap({ lat, lng }: { lat: number; lng: number }) {
  return <LeafletMap value={{ lat, lng }} readOnly height={220} />;
}
