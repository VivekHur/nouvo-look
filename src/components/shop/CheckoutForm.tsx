"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatRs } from "@/lib/money";
import { MapPicker } from "./MapPicker";
import type { LatLng } from "./LeafletMap";

type Props = {
  productIds: string[];
  expectedTotal: number;
  paymentQrAvailable: boolean;
  defaults: { name: string; phone: string; email: string };
  loggedInEmail: string | null;
};

const input =
  "block w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-ink focus:ring-2 focus:ring-blush-200";

export function CheckoutForm({ productIds, expectedTotal, paymentQrAvailable, defaults, loggedInEmail }: Props) {
  const t = useTranslations("checkout");
  const locale = useLocale();
  const router = useRouter();
  const [f, setF] = useState({ ...defaults, address: "" });
  const [pin, setPin] = useState<LatLng | null>(null);
  const [payment, setPayment] = useState<"QR" | "ON_DELIVERY">(paymentQrAvailable ? "QR" : "ON_DELIVERY");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; fields?: string[]; toCart?: boolean } | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          customerName: f.name,
          phone: f.phone,
          email: f.email,
          addressText: f.address,
          lat: pin?.lat ?? null,
          lng: pin?.lng ?? null,
          paymentMethod: payment,
          productIds,
          expectedTotal,
          locale,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        router.push(`/orders/${data.number}?t=${encodeURIComponent(data.accessToken)}&placed=1`);
        router.refresh();
        return;
      }
      const code = data?.error?.code;
      if (code === "ITEMS_UNAVAILABLE") setError({ message: t("errors.itemsUnavailable"), toCart: true });
      else if (code === "PRICE_CHANGED") setError({ message: t("errors.priceChanged", { total: formatRs(data.error.details.total, locale) }) });
      else if (code === "VALIDATION_ERROR" && Array.isArray(data?.error?.details))
        setError({ message: data.error.message, fields: data.error.details.map((d: { message: string }) => d.message) });
      else if (res.status === 422) setError({ message: data?.error?.message ?? t("errors.cartChanged"), toCart: true });
      else setError({ message: data?.error?.message ?? t("errors.generic") });
      router.refresh(); // shows the current items and total
      setBusy(false);
    } catch {
      setError({ message: t("errors.generic") });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <section>
        <h2 className="font-display text-2xl">{t("contact")}</h2>
        {loggedInEmail ? (
          <p className="mt-1 text-sm text-muted">{t("orderingAs", { email: loggedInEmail })}</p>
        ) : (
          <p className="mt-1 text-sm text-muted">
            {t("haveAccount")}{" "}
            <Link href="/account/login?next=/checkout" className="text-ink underline underline-offset-2">
              {t("logIn")}
            </Link>
          </p>
        )}
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium">{t("name")}</span>
            <input className={`${input} mt-1`} required minLength={2} maxLength={100} autoComplete="name" value={f.name} onChange={set("name")} />
          </label>
          <label className="block">
            <span className="text-sm font-medium">{t("phone")}</span>
            <input className={`${input} mt-1`} required type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="+230 5…" value={f.phone} onChange={set("phone")} />
          </label>
          <label className="block">
            <span className="text-sm font-medium">{t("email")}</span>
            <input className={`${input} mt-1`} required type="email" autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} />
          </label>
          <p className="-mt-2 text-xs text-muted sm:col-span-2">{t("emailHint")}</p>
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">{t("delivery")}</h2>
        <label className="mt-4 block">
          <span className="text-sm font-medium">{t("address")}</span>
          <textarea
            className={`${input} mt-1 min-h-24`}
            required
            minLength={5}
            maxLength={500}
            autoComplete="street-address"
            value={f.address}
            onChange={set("address")}
          />
          <span className="mt-1 block text-xs text-muted">{t("addressHint")}</span>
        </label>
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium">{t("mapTitle")}</p>
          <MapPicker value={pin} onChange={setPin} />
        </div>
      </section>

      <section>
        <h2 className="font-display text-2xl">{t("payment")}</h2>
        <div className="mt-4 grid gap-3">
          {paymentQrAvailable && (
            <PaymentOption checked={payment === "QR"} onChange={() => setPayment("QR")} title={t("payQr")} hint={t("payQrHint")} />
          )}
          <PaymentOption
            checked={payment === "ON_DELIVERY"}
            onChange={() => setPayment("ON_DELIVERY")}
            title={t("payOnDelivery")}
            hint={t("payOnDeliveryHint")}
          />
        </div>
      </section>

      {error && (
        <div role="alert" className="rounded-2xl bg-blush-100 px-4 py-3 text-sm text-rose-700">
          <p>{error.message}</p>
          {error.fields && error.fields.length > 0 && (
            <ul className="mt-1 list-inside list-disc">
              {error.fields.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
          {error.toCart && (
            <Link href="/cart" className="mt-2 inline-block font-medium underline underline-offset-2">
              {t("backToCart")}
            </Link>
          )}
        </div>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-full bg-ink py-4 text-sm font-medium text-white transition hover:bg-rose-700 disabled:opacity-60"
      >
        {busy ? t("placing") : t("placeOrder", { total: formatRs(expectedTotal, locale) })}
      </button>
    </form>
  );
}

function PaymentOption({ checked, onChange, title, hint }: { checked: boolean; onChange: () => void; title: string; hint: string }) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-2xl border p-4 transition ${checked ? "border-ink bg-blush-50" : "border-line hover:border-ink"}`}
    >
      <input type="radio" name="payment" checked={checked} onChange={onChange} className="mt-1 h-4 w-4 accent-rose-600" />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  );
}
