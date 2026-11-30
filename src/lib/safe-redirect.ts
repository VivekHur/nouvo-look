/** Only allow redirects to admin pages on this site (prevents open redirects). */
export function safeAdminPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/admin") || next.startsWith("//") || next.includes("\\")) return "/admin";
  if (next.startsWith("/admin/login")) return "/admin";
  return next;
}

/** Any page on this site (relative path only), never the refresh route itself. */
export function safeLocalPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  if (next.startsWith("/session/")) return fallback;
  return next;
}
