import type { Metadata, Viewport } from "next";
import { fontVars } from "../fonts";
import "../globals.css";

// Root layout for the admin (English only). Customer pages use app/[locale]/layout.tsx.
export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Nouvo Look admin" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={fontVars}>
      <body className="min-h-dvh font-sans antialiased">{children}</body>
    </html>
  );
}
