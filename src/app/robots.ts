import type { MetadataRoute } from "next";

/** Search engines: index the shop, skip the admin, the API and private customer pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/session/", "/*/cart", "/*/checkout", "/*/account", "/*/orders/", "/*/wishlist"],
    },
  };
}
