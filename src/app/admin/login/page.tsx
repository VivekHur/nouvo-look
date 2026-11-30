import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { safeAdminPath } from "@/lib/safe-redirect";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeAdminPath((await searchParams).next);
  const user = await getSessionUser();
  if (user?.role === "ADMIN") redirect(next);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-blush-50 px-4">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 shadow-sm">
        <h1 className="text-center font-display text-3xl font-medium">Nouvo Look</h1>
        <p className="mt-1 text-center text-sm text-muted">Admin</p>
        <LoginForm next={next} />
      </div>
    </main>
  );
}
