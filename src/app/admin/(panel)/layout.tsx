import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { LogoutButton } from "@/components/admin/LogoutButton";
import { AdminNav } from "@/components/admin/AdminNav";
import { countNewOrders } from "@/server/services/admin-orders";
import { countOrdersWithUnreadForAdmin } from "@/server/services/chat";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  // The proxy already guards /admin; this re-checks against the database.
  const user = await getSessionUser();
  if (user?.role !== "ADMIN") redirect("/admin/login");
  const [newOrders, unreadChats] = await Promise.all([countNewOrders(), countOrdersWithUnreadForAdmin()]);

  return (
    <div className="min-h-dvh bg-blush-50">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Link href="/admin" className="font-display text-2xl font-medium">
            Nouvo Look <span className="font-sans text-xs uppercase tracking-widest text-muted">admin</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden text-sm text-muted sm:inline">{user.email}</span>
            <LogoutButton />
          </div>
        </div>
        <div className="mx-auto max-w-6xl px-2 sm:px-4">
          <AdminNav initial={{ newOrders, unreadChats }} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">{children}</main>
    </div>
  );
}
