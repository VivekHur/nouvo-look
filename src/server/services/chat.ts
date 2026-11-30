import type { MessageSender } from "@/generated/prisma/client";
import { prisma } from "@/server/db";
import { ApiError } from "@/server/http/errors";
import { z } from "@/server/http/zod";
import { sendChatNotification } from "@/server/email/chat-notification";

/**
 * Order chat between the customer and the shop (one conversation per website order).
 * Clients poll for new messages every few seconds (`since`). Reading the conversation
 * marks it read for that side. New messages trigger an email to the other side, at most
 * once every 15 minutes per order, and not while they're actively on the chat.
 */

export const MAX_MESSAGE_LENGTH = 2000;
export const NOTIFY_THROTTLE_MS = 15 * 60_000;
export const ACTIVE_WINDOW_MS = 60_000;

export const MessageInput = z
  .object({ body: z.string().trim().min(1, "Write a message").max(MAX_MESSAGE_LENGTH) })
  .openapi("ChatMessageInput");

export const MessagesQuery = z.object({
  since: z.iso.datetime({ offset: true }).optional().catch(undefined),
});

export type ChatMessageDto = { id: string; sender: MessageSender; body: string; createdAt: Date };

const dto = (m: { id: string; sender: MessageSender; body: string; createdAt: Date }): ChatMessageDto => ({
  id: m.id,
  sender: m.sender,
  body: m.body,
  createdAt: m.createdAt,
});

/** Messages (oldest first). With `since`, only newer ones. Marks the conversation read for `reader`. */
export async function readMessages(orderId: string, reader: MessageSender, since?: string) {
  const messages = await prisma.chatMessage.findMany({
    where: { orderId, ...(since ? { createdAt: { gt: new Date(since) } } : {}) },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 500,
  });
  await prisma.order.update({
    where: { id: orderId },
    data: reader === "ADMIN" ? { adminLastReadAt: new Date() } : { customerLastReadAt: new Date() },
  });
  return messages.map(dto);
}

/** Messages without changing read status (server-rendered first view). */
export async function peekMessages(orderId: string) {
  const messages = await prisma.chatMessage.findMany({ where: { orderId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 500 });
  return messages.map(dto);
}

export async function postMessage(orderId: string, sender: MessageSender, body: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, select: { id: true, source: true } });
  if (!order) throw new ApiError(404, "NOT_FOUND", "Order not found");
  if (order.source !== "WEBSITE") throw new ApiError(422, "VALIDATION_ERROR", "Offline sales don't have a chat");

  const now = new Date();
  const [message] = await prisma.$transaction([
    prisma.chatMessage.create({ data: { orderId, sender, body } }),
    // Writing a message means you've read the conversation.
    prisma.order.update({ where: { id: orderId }, data: sender === "ADMIN" ? { adminLastReadAt: now } : { customerLastReadAt: now } }),
  ]);

  try {
    await maybeNotify(orderId, sender, now);
  } catch (e) {
    console.error("[email] Chat notification failed", e);
  }
  return dto(message);
}

/** Emails the other side, unless they were emailed recently or are on the chat right now. */
async function maybeNotify(orderId: string, sender: MessageSender, now: Date) {
  const order = await prisma.order.findUniqueOrThrow({ where: { id: orderId } });
  const toCustomer = sender === "ADMIN";
  const lastRead = toCustomer ? order.customerLastReadAt : order.adminLastReadAt;
  const lastNotified = toCustomer ? order.customerNotifiedAt : order.adminNotifiedAt;
  if (lastRead && now.getTime() - lastRead.getTime() < ACTIVE_WINDOW_MS) return; // they're looking at it
  if (lastNotified && now.getTime() - lastNotified.getTime() < NOTIFY_THROTTLE_MS) return;
  if (toCustomer && !order.email) return;

  // Claim the slot first so two quick messages don't send two emails.
  const claimed = await prisma.order.updateMany({
    where: {
      id: orderId,
      ...(toCustomer
        ? { OR: [{ customerNotifiedAt: null }, { customerNotifiedAt: { lt: new Date(now.getTime() - NOTIFY_THROTTLE_MS) } }] }
        : { OR: [{ adminNotifiedAt: null }, { adminNotifiedAt: { lt: new Date(now.getTime() - NOTIFY_THROTTLE_MS) } }] }),
    },
    data: toCustomer ? { customerNotifiedAt: now } : { adminNotifiedAt: now },
  });
  if (claimed.count !== 1) return;
  await sendChatNotification(orderId, toCustomer ? "CUSTOMER" : "ADMIN");
}

// ------------------------------------------------------------------ Unread counts

/** Unread customer messages per order, for the admin. */
export async function adminUnreadByOrder(orderIds?: string[]): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<{ orderId: string; count: bigint }[]>`
    SELECT m."orderId", COUNT(*)::bigint AS count
    FROM "ChatMessage" m JOIN "Order" o ON o.id = m."orderId"
    WHERE m.sender::text = 'CUSTOMER' AND (o."adminLastReadAt" IS NULL OR m."createdAt" > o."adminLastReadAt")
    GROUP BY m."orderId"`;
  const map = new Map(rows.map((r) => [r.orderId, Number(r.count)]));
  if (orderIds) for (const id of map.keys()) if (!orderIds.includes(id)) map.delete(id);
  return map;
}

/** Number of orders with unread customer messages (admin badge). */
export async function countOrdersWithUnreadForAdmin() {
  return (await adminUnreadByOrder()).size;
}

/** Unread shop messages per order, for a customer's orders. */
export async function customerUnreadByOrder(orderIds: string[]): Promise<Map<string, number>> {
  if (!orderIds.length) return new Map();
  const rows = await prisma.$queryRaw<{ orderId: string; count: bigint }[]>`
    SELECT m."orderId", COUNT(*)::bigint AS count
    FROM "ChatMessage" m JOIN "Order" o ON o.id = m."orderId"
    WHERE m.sender::text = 'ADMIN' AND m."orderId" = ANY(${orderIds})
      AND (o."customerLastReadAt" IS NULL OR m."createdAt" > o."customerLastReadAt")
    GROUP BY m."orderId"`;
  return new Map(rows.map((r) => [r.orderId, Number(r.count)]));
}
