import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import { prisma } from "@/server/db";
import { orderAccessToken } from "@/server/auth/order-link";
import { formatOrderNumber } from "@/lib/money";
import { escapeHtml, sendMail } from "./mailer";
import { orderLink } from "./order-confirmation";

const MESSAGES = { en, fr } as const;
const appUrl = () => (process.env.APP_URL || "http://localhost:3001").replace(/\/$/, "");

function layout(locale: string, inner: string) {
  return `<!doctype html><html lang="${locale}"><body style="margin:0;background:#fdf7f7;font-family:Helvetica,Arial,sans-serif;color:#2b2326">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <p style="font-family:Georgia,serif;font-size:28px;margin:0 0 16px">Nouvo Look</p>
  <div style="background:#fff;border-radius:16px;padding:24px">${inner}</div>
</div></body></html>`;
}

const button = (href: string, label: string) =>
  `<p style="text-align:center;margin:24px 0 8px"><a href="${escapeHtml(href)}" style="background:#2b2326;color:#fff;text-decoration:none;padding:12px 24px;border-radius:999px;display:inline-block">${escapeHtml(label)}</a></p>`;

const quote = (text: string) =>
  `<blockquote style="margin:16px 0;padding:12px 16px;background:#f9eceb;border-radius:12px;white-space:pre-line">${escapeHtml(text)}</blockquote>`;

/** Email about the latest chat message on an order, to the customer or to the admin. */
export async function sendChatNotification(orderId: string, to: "CUSTOMER" | "ADMIN") {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const last = await prisma.chatMessage.findFirst({
    where: { orderId, sender: to === "CUSTOMER" ? "ADMIN" : "CUSTOMER" },
    orderBy: { createdAt: "desc" },
  });
  if (!last) return;
  const number = formatOrderNumber(order.number);
  const excerpt = last.body.length > 600 ? `${last.body.slice(0, 600)}…` : last.body;

  if (to === "CUSTOMER") {
    if (!order.email) return;
    const locale = order.locale === "fr" ? "fr" : "en";
    const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "email" });
    const link = `${orderLink(locale, order.number, orderAccessToken(order.id))}#chat`;
    await sendMail({
      to: order.email,
      subject: t("chatSubject", { number }),
      html: layout(
        locale,
        `<p style="margin:0 0 8px">${escapeHtml(t("greeting", { name: order.customerName }))}</p>
         <p style="margin:0">${escapeHtml(t("chatIntro", { number }))}</p>${quote(excerpt)}
         ${button(link, t("chatReply"))}
         <p style="text-align:center;margin:0;color:#7a6d71;font-size:12px">${escapeHtml(t("linkHint"))}</p>`,
      ),
      text: [t("greeting", { name: order.customerName }), "", t("chatIntro", { number }), "", excerpt, "", `${t("chatReply")}: ${link}`].join("\n"),
    });
    return;
  }

  // To the shop owner (admin is English only)
  const admin = await prisma.user.findFirst({ where: { role: "ADMIN" }, select: { email: true } });
  if (!admin) return;
  const link = `${appUrl()}/admin/orders/${order.id}`;
  await sendMail({
    to: admin.email,
    subject: `New message from ${order.customerName} (${number})`,
    html: layout("en", `<p style="margin:0">${escapeHtml(order.customerName)} wrote about order <b>${number}</b>:</p>${quote(excerpt)}${button(link, "Open the order")}`),
    text: [`${order.customerName} wrote about order ${number}:`, "", excerpt, "", `Open the order: ${link}`].join("\n"),
  });
}
