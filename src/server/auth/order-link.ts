import { createHmac } from "node:crypto";

/**
 * Private order-page tokens. The token is derived from the order id with the
 * server secret (HMAC), so any email (confirmation, chat notification...) can
 * include the link without the token being stored. Only its hash is kept on the
 * order for lookups. Changing JWT_SECRET invalidates existing order links.
 */
export function orderAccessToken(orderId: string): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error("JWT_SECRET is missing or too short");
  return createHmac("sha256", secret).update(`order-link:${orderId}`).digest("base64url");
}
