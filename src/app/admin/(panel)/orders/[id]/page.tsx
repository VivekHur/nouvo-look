import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError } from "@/server/http/errors";
import { contactLinks, getAdminOrder } from "@/server/services/admin-orders";
import { formatRs } from "@/lib/money";
import { formatSizes } from "@/lib/sizes";
import { Card } from "@/components/admin/ui";
import { OrderMap } from "@/components/shop/OrderMap";
import { OrderItemActions, OrderNotes, OrderStatusControl } from "@/components/admin/OrderControls";
import { muDateTime, OrderStatusBadge, PAYMENT_LABEL } from "@/components/admin/order-labels";
import { adminUnreadByOrder, peekMessages } from "@/server/services/chat";
import { ChatBox } from "@/components/ChatBox";

export const dynamic = "force-dynamic";

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await getAdminOrder(id).catch((e) => {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  });
  const links = contactLinks(o);
  const [messages, unread] = await Promise.all([peekMessages(o.id), adminUnreadByOrder([o.id]).then((m) => m.get(o.id) ?? 0)]);
  const open = o.allowedStatuses.length > 0;
  const keptItems = o.items.filter((i) => i.state !== "RELEASED");

  return (
    <div>
      <p className="mb-2 text-sm">
        <Link href="/admin/orders" className="text-muted hover:text-ink">
          ← Orders
        </Link>
      </p>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-medium">{o.displayNumber}</h1>
        <OrderStatusBadge status={o.status} />
        <span className="text-sm text-muted">
          {o.source === "OFFLINE" ? "Offline sale" : "Website"} · placed {muDateTime(o.placedAt)} · {o.locale.toUpperCase()}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {o.source === "WEBSITE" && <OrderStatusControl orderId={o.id} status={o.status} allowed={o.allowedStatuses} />}

          {o.source === "WEBSITE" && (
            <Card
              title={
                <span className="flex items-center gap-2">
                  Chat with {o.customerName.split(" ")[0]}
                  {unread > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-medium text-white">{unread} new</span>}
                </span>
              }
            >
              <ChatBox
                url={`/api/v1/admin/orders/${o.id}/messages`}
                me="ADMIN"
                initial={messages}
                labels={{
                  empty: "No messages yet. Write to the customer to arrange the delivery.",
                  placeholder: "Write a message…",
                  send: "Send",
                  sending: "Sending…",
                  you: "You",
                  other: o.customerName.split(" ")[0],
                  error: "Couldn't send. Please try again.",
                  hint: "Enter to send · Shift+Enter for a new line · The customer gets an email (at most every 15 min)",
                }}
              />
            </Card>
          )}

          <Card title={`Items (${keptItems.length})`}>
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className={`flex gap-3 py-3 ${i.state === "RELEASED" ? "opacity-50" : ""}`}>
                  <div className="h-20 w-15 shrink-0 overflow-hidden rounded-lg bg-blush-50">
                    {i.imageUrl && <img src={i.imageUrl} alt="" className="h-full w-full object-cover" />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className={i.state === "RELEASED" ? "line-through" : ""}>
                      {i.productId ? (
                        <Link href={`/admin/products/${i.productId}`} className="hover:underline">
                          {i.titleEn}
                        </Link>
                      ) : (
                        i.titleEn
                      )}
                    </p>
                    <p className="text-xs text-muted">
                      {[i.categoryName, formatSizes(i.letterSizes), i.euSizes.length ? `EU ${formatSizes(i.euSizes)}` : "", i.batchName].filter(Boolean).join(" · ")}
                    </p>
                    <p className="mt-0.5 text-xs">
                      {i.state === "SOLD" && <span className="text-emerald-700">Sold {muDateTime(i.soldAt)}</span>}
                      {i.state === "RELEASED" && <span>Released (back on sale)</span>}
                      {i.state === "ACTIVE" && <span className="text-amber-800">Reserved</span>}
                    </p>
                    {open && i.state === "ACTIVE" && i.productId && <OrderItemActions productId={i.productId} canRelease={keptItems.length > 1} />}
                  </div>
                  <div className="text-right text-sm">
                    <p>{formatRs(i.finalPrice)}</p>
                    {i.discountAmount > 0 && <s className="text-xs text-muted">{formatRs(i.originalPrice)}</s>}
                  </div>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm sm:ml-auto sm:max-w-xs">
              <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatRs(o.subtotal)}</dd></div>
              {o.discountTotal > 0 && <div className="flex justify-between text-rose-700"><dt>Discounts</dt><dd>−{formatRs(o.discountTotal)}</dd></div>}
              <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{formatRs(o.deliveryFee)}</dd></div>
              <div className="flex justify-between text-base font-semibold"><dt>Total</dt><dd>{formatRs(o.total)}</dd></div>
            </dl>
          </Card>

          <OrderNotes orderId={o.id} initial={o.adminNotes} />
        </div>

        <div className="space-y-4">
          <Card title="Customer">
            <p className="font-medium">{o.customerName}</p>
            <div className="mt-2 space-y-1 text-sm">
              {o.phone && (
                <p>
                  {o.phone}{" "}
                  {links.tel && <a className="ml-1 text-rose-700 underline" href={links.tel}>Call</a>}{" "}
                  {links.whatsapp && <a className="ml-1 text-rose-700 underline" href={links.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                </p>
              )}
              {o.email && (
                <p>
                  <a className="text-rose-700 underline" href={`mailto:${o.email}`}>{o.email}</a>
                </p>
              )}
              <p className="text-xs text-muted">{o.hasAccount ? "Has a customer account" : o.source === "WEBSITE" ? "Guest checkout" : ""}</p>
            </div>
          </Card>

          <Card title="Delivery">
            <p className="whitespace-pre-line text-sm">{o.addressText || "—"}</p>
            {o.lat !== null && o.lng !== null ? (
              <div className="mt-3">
                <OrderMap lat={o.lat} lng={o.lng} />
                <div className="mt-2 flex gap-3 text-sm">
                  {links.googleMaps && <a className="text-rose-700 underline" href={links.googleMaps} target="_blank" rel="noopener noreferrer">Open in Google Maps</a>}
                  {links.osm && <a className="text-muted underline" href={links.osm} target="_blank" rel="noopener noreferrer">OpenStreetMap</a>}
                </div>
              </div>
            ) : (
              o.source === "WEBSITE" && <p className="mt-2 text-xs text-muted">No map pin.</p>
            )}
          </Card>

          <Card title="Payment">
            <p className="text-sm font-medium">{PAYMENT_LABEL[o.paymentMethod]}</p>
            <dl className="mt-2 space-y-1 text-sm">
              {(
                [
                  ["Placed", o.placedAt],
                  ["Paid", o.paidAt],
                  ["Out for delivery", o.outForDeliveryAt],
                  ["Completed", o.completedAt],
                  ["Cancelled", o.cancelledAt],
                ] as const
              )
                .filter(([, d]) => d)
                .map(([label, d]) => (
                  <div key={label} className="flex justify-between gap-3">
                    <dt className="text-muted">{label}</dt>
                    <dd>{muDateTime(d)}</dd>
                  </div>
                ))}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
