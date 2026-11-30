/** Only allow redirects to admin pages on this site (prevents open redirects). */
export function safeAdminPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/admin") || next.startsWith("//") || next.includes("\\")) return "/admin";
  if (next.startsWith("/admin/login") || next.startsWith("/admin/session")) return "/admin";
  return next;
}
