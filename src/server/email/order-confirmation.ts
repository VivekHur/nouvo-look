import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { prisma } from "@/server/db";
import { storage } from "@/server/storage";
import { formatOrderNumber, formatRs } from "@/lib/money";
import { formatSizes } from "@/lib/sizes";
import { escapeHtml, sendMail } from "./mailer";

const MESSAGES = { en, fr } as const;

export function orderLink(locale: string, number: number, accessToken: string) {
  const base = (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");
  return `${base}/${locale}/orders/${number}?t=${encodeURIComponent(accessToken)}`;
}

/** Order confirmation, in the language the customer ordered in. */
export async function sendOrderConfirmation(orderId: string, accessToken: string) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (!order.email) return;
  const settings = await prisma.setting.findUnique({ where: { id: 1 } });
  const locale = order.locale === "fr" ? "fr" : "en";
  const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "email" });
  const rs = (n: number) => formatRs(n, locale);
  const number = formatOrderNumber(order.number);
  const link = orderLink(locale, order.number, accessToken);
  const base = (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");

  const qr = order.paymentMethod === "QR" && settings?.paymentQrKey ? await storage().get(settings.paymentQrKey) : null;

  const items = order.items.map((i) => ({
    title: locale === "fr" && i.titleFr?.trim() ? i.titleFr : i.titleEn,
    sizes: [formatSizes(i.letterSizes), i.euSizes.length ? `EU ${formatSizes(i.euSizes)}` : ""].filter(Boolean).join(" · "),
    image: i.imageKey ? `${base}/media/${i.imageKey}` : null,
    price: i.finalPrice,
    original: i.discountAmount > 0 ? i.originalPrice : null,
  }));
  const payText = order.paymentMethod === "QR" ? t("payQr", { total: rs(order.total), number }) : t("payOnDelivery", { total: rs(order.total) });

  const row = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:4px 0;color:#7a6d71">${label}</td><td style="padding:4px 0;text-align:right;${bold ? "font-weight:600;font-size:16px" : ""}">${value}</td></tr>`;

  const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:#fdf7f7;font-family:Helvetica,Arial,sans-serif;color:#2b2326">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <p style="font-family:Georgia,serif;font-size:28px;margin:0 0 16px">Nouvo Look</p>
  <div style="background:#fff;border-radius:16px;padding:24px">
    <p style="margin:0 0 8px">${escapeHtml(t("greeting", { name: order.customerName }))}</p>
    <p style="margin:0 0 16px">${escapeHtml(t("orderIntro"))}</p>
    <p style="margin:0 0 12px;font-weight:600">${number}</p>
    <table style="width:100%;border-collapse:collapse">${items
      .map(
        (i) => `<tr><td style="padding:8px 0;width:64px">${i.image ? `<img src="${escapeHtml(i.image)}" width="56" height="75" style="border-radius:8px;object-fit:cover;display:block" alt="">` : ""}</td>
        <td style="padding:8px 8px">${escapeHtml(i.title)}<br><span style="color:#7a6d71;font-size:13px">${escapeHtml(i.sizes)}</span></td>
        <td style="padding:8px 0;text-align:right;white-space:nowrap">${rs(i.price)}${i.original ? `<br><s style="color:#7a6d71;font-size:12px">${rs(i.original)}</s>` : ""}</td></tr>`,
      )
      .join("")}</table>
    <table style="width:100%;border-collapse:collapse;margin-top:12px;border-top:1px solid #ece4e5">
      ${row(t("subtotal"), rs(order.subtotal))}
      ${order.discountTotal > 0 ? row(t("discount"), `−${rs(order.discountTotal)}`) : ""}
      ${row(t("delivery"), rs(order.deliveryFee))}
      ${row(t("total"), rs(order.total), true)}
    </table>
    <p style="margin:20px 0 6px;font-weight:600">${escapeHtml(t("howToPay"))}</p>
    <p style="margin:0">${escapeHtml(payText)}</p>
    ${qr ? `<p style="text-align:center;margin:16px 0"><img src="cid:payment-qr" width="220" alt="QR" style="border:1px solid #ece4e5;border-radius:12px"></p>` : ""}
    <p style="margin:20px 0 6px;font-weight:600">${escapeHtml(t("address"))}</p>
    <p style="margin:0;white-space:pre-line">${escapeHtml(order.addressText ?? "")}</p>
    <p style="text-align:center;margin:28px 0 8px"><a href="${escapeHtml(link)}" style="background:#2b2326;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;display:inline-block">${escapeHtml(t("viewOrder"))}</a></p>
    <p style="text-align:center;margin:0;color:#7a6d71;font-size:12px">${escapeHtml(t("linkHint"))}</p>
    <p style="margin:24px 0 0;color:#7a6d71;font-size:13px">${escapeHtml(t("finalSale"))}</p>
  </div>
  <p style="text-align:center;color:#7a6d71;font-size:12px;margin:16px 0">${escapeHtml(t("footer"))}</p>
</div></body></html>`;

  const text = [
    t("greeting", { name: order.customerName }),
    "",
    t("orderIntro"),
    "",
    number,
    ...items.map((i) => `- ${i.title} (${i.sizes}): ${rs(i.price)}`),
    "",
    `${t("subtotal")}: ${rs(order.subtotal)}`,
    ...(order.discountTotal > 0 ? [`${t("discount")}: −${rs(order.discountTotal)}`] : []),
    `${t("delivery")}: ${rs(order.deliveryFee)}`,
    `${t("total")}: ${rs(order.total)}`,
    "",
    `${t("howToPay")}: ${payText}`,
    "",
    `${t("address")}: ${order.addressText ?? ""}`,
    "",
    `${t("viewOrder")}: ${link}`,
    t("linkHint"),
    "",
    t("finalSale"),
  ].join("\n");

  await sendMail({
    to: order.email,
    subject: t("orderSubject", { number }),
    html,
    text,
    attachments: qr ? [{ filename: "payment-qr.png", content: qr.data, cid: "payment-qr", contentType: "image/png" }] : undefined,
  });
}
