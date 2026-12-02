import { createTranslator } from "next-intl";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import type { OrderStatus } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { orderAccessToken } from "@/server/auth/order-link";
import { formatOrderNumber, formatRs } from "@/lib/money";
import { escapeHtml, sendMail } from "./mailer";
import { emailButton, emailLayout, emailP } from "./layout";
import { orderLink } from "./order-confirmation";

const MESSAGES = { en, fr } as const;
export const STATUS_EMAILS: OrderStatus[] = ["PAID", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED"];

/** Tells the customer about a status change (paid, on its way, completed, cancelled), in their language. */
export async function sendOrderStatusEmail(orderId: string, status: OrderStatus) {
  if (!STATUS_EMAILS.includes(status)) return;
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  if (!order.email || order.source !== "WEBSITE") return;
  const locale = order.locale === "fr" ? "fr" : "en";
  const t = createTranslator({ locale, messages: MESSAGES[locale], namespace: "email" });
  const number = formatOrderNumber(order.number);
  const key = status as "PAID" | "OUT_FOR_DELIVERY" | "COMPLETED" | "CANCELLED";
  const text = t(`statusText.${key}`, { total: formatRs(order.total, locale) });
  const link = orderLink(locale, order.number, orderAccessToken(order.id));

  await sendMail({
    to: order.email,
    subject: t(`statusSubject.${key}`, { number }),
    html: emailLayout(
      locale,
      `${emailP(t("greeting", { name: order.customerName }))}
       ${emailP(text)}
       <p style="margin:0 0 12px;font-weight:600">${escapeHtml(number)} · ${escapeHtml(formatRs(order.total, locale))}</p>
       ${emailButton(link, t("viewOrder"))}
       ${status === "COMPLETED" ? `<p style="margin:16px 0 0;color:#7a6d71;font-size:13px">${escapeHtml(t("finalSale"))}</p>` : ""}`,
      t("footer"),
    ),
    text: [t("greeting", { name: order.customerName }), "", text, "", `${number} · ${formatRs(order.total, locale)}`, "", `${t("viewOrder")}: ${link}`].join("\n"),
  });
}
