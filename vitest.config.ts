import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    setupFiles: ["tests/setup.ts"],
    // Integration tests share one test database, so run files one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    // next-intl's ESM build imports "next/server" without an extension; let Vite resolve it.
    server: { deps: { inline: ["next-intl"] } },
  },
});
