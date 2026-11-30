import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSessionClaims } from "@/server/auth/session";
import { findAccessibleOrder, getCustomerOrder } from "@/server/services/orders";
import { customerUnreadByOrder, peekMessages } from "@/server/services/chat";
import { ChatBox } from "@/components/ChatBox";
import type { ShopLocale } from "@/server/services/shop";
import { formatRs } from "@/lib/money";
import { formatSizes } from "@/lib/sizes";
import { OrderTotals } from "@/components/shop/OrderTotals";
import { OrderMap } from "@/components/shop/OrderMap";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

const STEPS = ["PLACED", "PAID", "OUT_FOR_DELIVERY", "COMPLETED"] as const;

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: ShopLocale; number: string }>;
  searchParams: Promise<{ t?: string; placed?: string }>;
}) {
  const { locale, number } = await params;
  const { t: token, placed } = await searchParams;
  setRequestLocale(locale);
  const claims = await getSessionClaims();
  const access = { userId: claims?.sub, token };
  const [order, row] = await Promise.all([getCustomerOrder(Number(number), access, locale), findAccessibleOrder(Number(number), access)]);
  if (!order || !row) notFound();

  const [t, tc, tp, tchat, messages, unread] = await Promise.all([
    getTranslations("order"),
    getTranslations("cart"),
    getTranslations("product"),
    getTranslations("chat"),
    peekMessages(row.id),
    customerUnreadByOrder([row.id]).then((m) => m.get(row.id) ?? 0),
  ]);
  const rs = (n: number) => formatRs(n, locale);
  const date = (d: Date) => d.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Indian/Mauritius" });
  const stepIndex = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  const awaitingPayment = order.status === "PLACED";

  return (
    <div className="mx-auto max-w-3xl px-4 pt-6">
      {placed && (
        <div className="mb-6 rounded-3xl bg-blush-50 px-5 py-6 text-center">
          <p className="font-display text-3xl">{t("thanksTitle", { name: order.customerName.split(" ")[0] })}</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t("thanksText", { email: order.email ?? "" })}</p>
        </div>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-display text-3xl">{t("title", { number: order.displayNumber })}</h1>
        <p className="text-sm text-muted">{t("placedOn", { date: date(order.placedAt) })}</p>
      </div>

      {/* Status */}
      {order.status === "CANCELLED" ? (
        <p className="mt-4 rounded-2xl bg-blush-100 px-4 py-3 text-sm text-rose-700">{t("cancelledText")}</p>
      ) : (
        <ol className="mt-5 grid grid-cols-4 gap-1 text-center text-[11px] sm:text-xs">
          {STEPS.map((s, i) => (
            <li key={s}>
              <div className={`h-1.5 rounded-full ${i <= stepIndex ? "bg-rose-600" : "bg-blush-100"}`} />
              <p className={`mt-1.5 ${i === stepIndex ? "font-medium text-ink" : "text-muted"}`}>{t(`status.${s}`)}</p>
            </li>
          ))}
        </ol>
      )}

      {/* Payment */}
      {order.status !== "CANCELLED" && (
        <section className="mt-6 rounded-2xl border border-line p-5">
          <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("paymentTitle")}</h2>
          {order.paymentMethod === "QR" && order.paymentQrUrl ? (
            <div className="mt-3 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
              <img src={order.paymentQrUrl} alt="QR" className="h-56 w-56 rounded-xl border border-line bg-white object-contain p-2" />
              <div>
                <p className="font-display text-2xl">{t("payQrTitle", { total: rs(order.total) })}</p>
                <p className="mt-2 text-sm text-muted">{t("payQrText", { total: rs(order.total), number: order.displayNumber })}</p>
              </div>
            </div>
          ) : order.paymentMethod === "ON_DELIVERY" && awaitingPayment ? (
            <p className="mt-2 text-sm">{t("payOnDeliveryText", { total: rs(order.total) })}</p>
          ) : (
            <p className="mt-2 text-sm">{t(`status.${order.status}`)}</p>
          )}
          {awaitingPayment && <p className="mt-3 text-sm text-muted">{t("contactSoon")}</p>}
        </section>
      )}

      {/* Chat */}
      <section id="chat" className="mt-6 scroll-mt-24 rounded-2xl border border-line p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl">{tchat("title")}</h2>
          {unread > 0 && <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-medium text-white">{tchat("newCount", { count: unread })}</span>}
        </div>
        <p className="mt-1 text-sm text-muted">{tchat("intro")}</p>
        <div className="mt-4">
          <ChatBox
            url={`/api/v1/orders/${order.number}/messages`}
            headers={token ? { "x-order-token": token } : {}}
            me="CUSTOMER"
            initial={messages}
            locale={locale}
            labels={{
              empty: tchat("empty"),
              placeholder: tchat("placeholder"),
              send: tchat("send"),
              sending: tchat("sending"),
              you: tchat("you"),
              other: tchat("shop"),
              error: tchat("error"),
              hint: tchat("hint"),
            }}
          />
        </div>
      </section>

      {/* Items */}
      <section className="mt-6">
        <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("items")}</h2>
        <ul className="mt-2 divide-y divide-line border-y border-line">
          {order.items.map((i) => (
            <li key={i.id} className={`flex gap-3 py-3 ${i.removed ? "opacity-50" : ""}`}>
              <div className="h-20 w-15 shrink-0 overflow-hidden rounded-lg bg-blush-50">
                {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                <p className={i.removed ? "line-through" : ""}>{i.title}</p>
                <p className="text-xs text-muted">{[formatSizes(i.letterSizes), i.euSizes.length ? `EU ${formatSizes(i.euSizes)}` : ""].filter(Boolean).join(" · ")}</p>
                {i.removed && <p className="mt-1 text-xs">{t("removed")}</p>}
              </div>
              <div className="text-right text-sm">
                <p>{rs(i.finalPrice)}</p>
                {i.discountAmount > 0 && <s className="text-xs text-muted">{rs(i.originalPrice)}</s>}
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 sm:ml-auto sm:max-w-xs">
          <OrderTotals
            subtotal={order.subtotal}
            discountTotal={order.discountTotal}
            deliveryFee={order.deliveryFee}
            total={order.total}
            locale={locale}
            labels={{ subtotal: tc("subtotal"), discount: tc("discount"), delivery: tc("delivery"), total: tc("total") }}
          />
        </div>
      </section>

      {/* Delivery */}
      <section className="mt-8">
        <h2 className="text-sm font-medium uppercase tracking-widest text-muted">{t("deliveryTitle")}</h2>
        <p className="mt-2 text-sm">
          {order.customerName} · {order.phone}
        </p>
        <p className="mt-1 whitespace-pre-line text-sm">{order.addressText}</p>
        {order.lat !== null && order.lng !== null && (
          <div className="mt-3">
            <OrderMap lat={order.lat} lng={order.lng} />
            <a
              href={`https://www.openstreetmap.org/?mlat=${order.lat}&mlon=${order.lng}#map=17/${order.lat}/${order.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-block text-xs text-muted underline underline-offset-2 hover:text-ink"
            >
              {t("openMap")}
            </a>
          </div>
        )}
      </section>

      <p className="mt-8 rounded-2xl border border-line px-4 py-3 text-sm">
        <span className="font-medium">{tp("finalSaleTitle")}.</span> <span className="text-muted">{tp("finalSaleText")}</span>
      </p>
      {token && <p className="mt-4 text-xs text-muted">{t("keepLink")}</p>}
    </div>
  );
}
