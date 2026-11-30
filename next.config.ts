import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // argon2 is a native module; keep it out of the server bundle.
  serverExternalPackages: ["argon2"],
  poweredByHeader: false,
};

export default nextConfig;
