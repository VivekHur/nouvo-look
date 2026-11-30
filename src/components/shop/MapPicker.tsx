"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { LatLng } from "./LeafletMap";

const LeafletMap = dynamic(() => import("./LeafletMap"), {
  ssr: false,
  loading: () => <div className="h-[280px] animate-pulse rounded-2xl bg-blush-50" />,
});

// Mauritius, Rodrigues and Agaléga
const inMauritius = (p: LatLng) => p.lat >= -21 && p.lat <= -10 && p.lng >= 56 && p.lng <= 64;

/** Optional delivery pin: hidden until the customer asks for it. */
export function MapPicker({ value, onChange }: { value: LatLng | null; onChange: (p: LatLng | null) => void }) {
  const t = useTranslations("checkout");
  const [open, setOpen] = useState(value !== null);
  const [locating, setLocating] = useState(false);
  const [flyTo, setFlyTo] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);

  const set = (p: LatLng) => {
    if (!inMauritius(p)) return;
    onChange({ lat: Math.round(p.lat * 1e6) / 1e6, lng: Math.round(p.lng * 1e6) / 1e6 });
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 rounded-full border border-line px-4 py-2.5 text-sm hover:border-ink">
        <span aria-hidden="true">📍</span> {t("mapAdd")}
      </button>
    );
  }

  return (
    <div>
      <p className="mb-2 text-xs text-muted">{t("mapHint")}</p>
      <LeafletMap value={value} onChange={set} flyTo={flyTo} />
      <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          disabled={locating}
          onClick={() => {
            if (!navigator.geolocation) return setError(t("mapLocationError"));
            setLocating(true);
            setError(null);
            navigator.geolocation.getCurrentPosition(
              (pos) => {
                setLocating(false);
                const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                if (!inMauritius(p)) return setError(t("mapLocationError"));
                set(p);
                setFlyTo(p);
              },
              () => {
                setLocating(false);
                setError(t("mapLocationError"));
              },
              { enableHighAccuracy: true, timeout: 10_000 },
            );
          }}
          className="rounded-full border border-line px-3.5 py-2 hover:border-ink disabled:opacity-50"
        >
          {locating ? t("mapLocating") : t("mapUseLocation")}
        </button>
        {value && (
          <>
            <span className="text-emerald-700">✓ {t("mapPinned")}</span>
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
              }}
              className="text-muted underline underline-offset-2 hover:text-ink"
            >
              {t("mapRemove")}
            </button>
          </>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
    </div>
  );
}
