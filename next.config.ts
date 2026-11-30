import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native modules: keep them out of the server bundle.
  serverExternalPackages: ["argon2", "sharp"],
  experimental: {
    // Photos are uploaded one per request, max 15 MB (the proxy defaults to 10 MB).
    proxyClientMaxBodySize: "16mb",
  },
  poweredByHeader: false,
  // The floating dev badge covers buttons on phone screens.
  devIndicators: false,
};

export default nextConfig;
