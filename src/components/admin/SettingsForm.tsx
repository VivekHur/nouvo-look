"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiClientError, errorMessage } from "@/lib/admin-api";
import { Button, Card, ErrorBox, Field, inputCls } from "./ui";

type Settings = {
  deliveryFee: number;
  soldVisibleDays: number;
  newBadgeDays: number;
  paymentQrUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  instagramUrl: string | null;
  facebookUrl: string | null;
};

export function SettingsForm({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [fee, setFee] = useState(String(settings.deliveryFee));
  const [days, setDays] = useState(String(settings.soldVisibleDays));
  const [newDays, setNewDays] = useState(String(settings.newBadgeDays));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setProblems([]);
    try {
      await api("/api/v1/admin/settings", {
        method: "PATCH",
        body: { deliveryFee: Math.round(Number(fee)), soldVisibleDays: Math.round(Number(days)), newBadgeDays: Math.round(Number(newDays)) },
      });
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setProblems(err.problems.filter((x) => x !== errorMessage(err)));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card title="Shop settings">
        <form onSubmit={save} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Delivery fee (Rs)"
              hint="One flat fee per order. Changing it doesn't affect orders already placed."
            >
              <input
                className={inputCls}
                type="number"
                min={0}
                step={1}
                required
                value={fee}
                onChange={(e) => {
                  setFee(e.target.value);
                  setSaved(false);
                }}
              />
            </Field>
            <Field
              label="Days sold items stay visible"
              hint="Sold items show a “Sold” badge in the shop for this many days, then disappear. 0 hides them straight away."
            >
              <input
                className={inputCls}
                type="number"
                min={0}
                max={365}
                step={1}
                required
                value={days}
                onChange={(e) => {
                  setDays(e.target.value);
                  setSaved(false);
                }}
              />
            </Field>
            <Field label="Days the “New” badge shows" hint="Pieces you've just put on sale get a “New” badge for this many days. 0 turns the badge off.">
              <input
                className={inputCls}
                type="number"
                min={0}
                max={60}
                step={1}
                required
                value={newDays}
                onChange={(e) => {
                  setNewDays(e.target.value);
                  setSaved(false);
                }}
              />
            </Field>
          </div>
          <ErrorBox message={error} problems={problems} />
          <div className="flex items-center gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Save settings"}
            </Button>
            {saved && !busy && <span className="text-sm text-emerald-700">Saved ✓</span>}
          </div>
        </form>
      </Card>
      <ContactCard settings={settings} />
      <QrCard url={settings.paymentQrUrl} />
    </div>
  );
}

function QrCard({ url }: { url: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Payment QR code">
      <p className="text-sm text-muted">Shown to customers who choose “Pay by QR” at checkout, together with the amount to pay.</p>
      <div className="mt-4 flex flex-wrap items-start gap-4">
        <div className="flex h-48 w-48 items-center justify-center overflow-hidden rounded-xl border border-line bg-white">
          {url ? <img src={url} alt="Payment QR code" className="h-full w-full object-contain" /> : <span className="text-sm text-muted">No QR code yet</span>}
        </div>
        <div className="flex flex-col gap-2">
          <Button onClick={() => input.current?.click()} disabled={busy}>
            {busy ? "Working…" : url ? "Replace QR code" : "Upload QR code"}
          </Button>
          {url && (
            <Button variant="danger" disabled={busy} onClick={() => confirm("Remove the QR code? “Pay by QR” won't work until you upload a new one.") && run(() => api("/api/v1/admin/settings/payment-qr", { method: "DELETE" }))}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) run(() => api("/api/v1/admin/settings/payment-qr", { file }));
        }}
      />
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </Card>
  );
}

function ContactCard({ settings }: { settings: Settings }) {
  const router = useRouter();
  const [f, setF] = useState({
    contactEmail: settings.contactEmail ?? "",
    contactPhone: settings.contactPhone ?? "",
    instagramUrl: settings.instagramUrl ?? "",
    facebookUrl: settings.facebookUrl ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setF({ ...f, [k]: e.target.value });
    setSaved(false);
  };
  return (
    <Card title="Contact details">
      <p className="mb-4 text-sm text-muted">Shown on the shop's Contact page. Leave a field empty to hide it.</p>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          setProblems([]);
          try {
            await api("/api/v1/admin/settings", { method: "PATCH", body: f });
            setSaved(true);
            router.refresh();
          } catch (err) {
            setError(errorMessage(err));
            if (err instanceof ApiClientError) setProblems(err.problems.filter((x) => x !== errorMessage(err)));
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">
            <input className={inputCls} type="email" value={f.contactEmail} onChange={set("contactEmail")} placeholder="hello@…" />
          </Field>
          <Field label="Phone / WhatsApp" hint="Customers get Call and WhatsApp buttons.">
            <input className={inputCls} type="tel" value={f.contactPhone} onChange={set("contactPhone")} placeholder="+230 5…" />
          </Field>
          <Field label="Instagram page">
            <input className={inputCls} type="url" value={f.instagramUrl} onChange={set("instagramUrl")} placeholder="https://instagram.com/…" />
          </Field>
          <Field label="Facebook page">
            <input className={inputCls} type="url" value={f.facebookUrl} onChange={set("facebookUrl")} placeholder="https://facebook.com/…" />
          </Field>
        </div>
        <ErrorBox message={error} problems={problems} />
        <div className="flex items-center gap-2">
          <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save contact details"}</Button>
          {saved && !busy && <span className="text-sm text-emerald-700">Saved ✓</span>}
        </div>
      </form>
    </Card>
  );
}
