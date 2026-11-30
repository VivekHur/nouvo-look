/** A customer page path (no language prefix) that's safe to send someone to after login. */
export function safeNextPath(next: string | undefined | null, fallback = "/account"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\") || next.startsWith("/admin")) return fallback;
  return next;
}
