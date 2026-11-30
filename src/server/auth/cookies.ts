/** Cookie names and options shared by API routes and the proxy. */
export const ACCESS_COOKIE = "nl_access";
export const REFRESH_COOKIE = "nl_refresh";

export const REFRESH_TOKEN_TTL_DAYS = 30;

export function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}
