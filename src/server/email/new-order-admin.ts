import { prisma } from "@/server/db";
import { formatOrderNumber, formatRs } from "@/lib/money";
import { formatSizes } from "@/lib/sizes";
import { escapeHtml, sendMail } from "./mailer";
import { appUrl, emailButton, emailLayout } from "./layout";

const PAYMENT = { QR: "Pay by QR", ON_DELIVERY: "Pay on delivery", CASH: "Cash", OTHER: "Other" } as const;

/** Alerts the shop owner that a new website order was placed (English, like the admin). */
export async function sendNewOrderAlert(orderId: string) {
  const [order, admin] = await Promise.all([
    prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } }),
    prisma.user.findFirst({ where: { role: "ADMIN" }, select: { email: true } }),
  ]);
  if (!admin) return;
  const number = formatOrderNumber(order.number);
  const link = `${appUrl()}/admin/orders/${order.id}`;
  const pin = order.lat !== null && order.lng !== null ? `https://www.google.com/maps/search/?api=1&query=${order.lat},${order.lng}` : null;
  const items = order.items.map((i) => `${i.titleEn} (${[formatSizes(i.letterSizes), i.euSizes.length ? `EU ${formatSizes(i.euSizes)}` : ""].filter(Boolean).join(" · ")}) · ${formatRs(i.finalPrice)}`);
  const rows: [string, string][] = [
    ["Customer", order.customerName],
    ["Phone", order.phone ?? ""],
    ["Email", order.email ?? ""],
    ["Address", order.addressText ?? ""],
    ["Payment", PAYMENT[order.paymentMethod]],
    ["Total", `${formatRs(order.total)} (incl. ${formatRs(order.deliveryFee)} delivery)`],
  ];

  await sendMail({
    to: admin.email,
    subject: `New order ${number} · ${formatRs(order.total)} · ${PAYMENT[order.paymentMethod]}`,
    html: emailLayout(
      "en",
      `<p style="margin:0 0 12px;font-size:18px;font-weight:600">New order ${escapeHtml(number)}</p>
       <ul style="margin:0 0 16px;padding-left:18px">${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>
       <table style="width:100%;border-collapse:collapse;font-size:14px">${rows
         .map(([k, v]) => `<tr><td style="padding:4px 8px 4px 0;color:#7a6d71;vertical-align:top">${k}</td><td style="padding:4px 0;white-space:pre-line">${escapeHtml(v)}</td></tr>`)
         .join("")}</table>
       ${pin ? `<p style="margin:12px 0 0"><a href="${escapeHtml(pin)}">Delivery pin on Google Maps</a></p>` : ""}
       ${emailButton(link, "Open the order")}`,
      "Nouvo Look admin",
    ),
    text: [`New order ${number}`, "", ...items.map((i) => `- ${i}`), "", ...rows.map(([k, v]) => `${k}: ${v}`), ...(pin ? [`Pin: ${pin}`] : []), "", `Open: ${link}`].join("\n"),
  });
}
