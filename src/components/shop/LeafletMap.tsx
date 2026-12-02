"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";

export type LatLng = { lat: number; lng: number };

// Centre of Mauritius
const MU_CENTER: LatLng = { lat: -20.25, lng: 57.55 };

// CSS pin instead of Leaflet's default image icons (which break with bundlers).
const pin = L.divIcon({
  className: "",
  html: '<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#a65853;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

function ClickToPlace({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function FlyTo({ to }: { to: LatLng | null }) {
  const map = useMap();
  useEffect(() => {
    if (to) map.flyTo([to.lat, to.lng], Math.max(map.getZoom(), 16), { duration: 0.6 });
  }, [to, map]);
  return null;
}

/** OpenStreetMap map. Editable: tap to place the pin, drag to adjust. */
export default function LeafletMap({
  value,
  onChange,
  flyTo,
  readOnly = false,
  height = 280,
}: {
  value: LatLng | null;
  onChange?: (p: LatLng) => void;
  flyTo?: LatLng | null;
  readOnly?: boolean;
  height?: number;
}) {
  const center = value ?? MU_CENTER;
  return (
    <MapContainer
      center={[center.lat, center.lng]}
      zoom={value ? 16 : 10}
      scrollWheelZoom={!readOnly}
      dragging={true}
      style={{ height, width: "100%", borderRadius: 16, zIndex: 0 }}
    >
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        maxZoom={19}
      />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pin}
          draggable={!readOnly}
          eventHandlers={
            readOnly
              ? undefined
              : {
                  dragend: (e) => {
                    const p = (e.target as L.Marker).getLatLng();
                    onChange?.({ lat: p.lat, lng: p.lng });
                  },
                }
          }
        />
      )}
      {!readOnly && onChange && <ClickToPlace onPick={onChange} />}
      <FlyTo to={flyTo ?? null} />
    </MapContainer>
  );
}
