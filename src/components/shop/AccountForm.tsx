"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Link, useRouter } from "@/i18n/navigation";

const input =
  "block w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-ink focus:ring-2 focus:ring-blush-200";

/** Log in / create account. `next` is a page path without the language prefix. */
export function AccountForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const t = useTranslations("account");
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string[] | null>(null);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const query = next !== "/account" ? `?next=${encodeURIComponent(next)}` : "";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/auth/${mode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(mode === "login" ? { email: f.email, password: f.password } : f),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const details = Array.isArray(data?.error?.details) ? data.error.details.map((d: { message: string }) => d.message) : [];
        setError(details.length ? details : [data?.error?.message ?? t("error")]);
        setBusy(false);
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError([t("error")]);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode === "register" && (
        <label className="block">
          <span className="text-sm font-medium">{t("name")}</span>
          <input className={`${input} mt-1`} required minLength={2} maxLength={100} autoComplete="name" value={f.name} onChange={set("name")} />
        </label>
      )}
      <label className="block">
        <span className="text-sm font-medium">{t("email")}</span>
        <input className={`${input} mt-1`} required type="email" autoComplete="email" maxLength={254} value={f.email} onChange={set("email")} />
      </label>
      {mode === "register" && (
        <label className="block">
          <span className="text-sm font-medium">{t("phone")}</span>
          <input className={`${input} mt-1`} type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={f.phone} onChange={set("phone")} />
        </label>
      )}
      <label className="block">
        <span className="text-sm font-medium">{t("password")}</span>
        <input
          className={`${input} mt-1`}
          required
          type="password"
          minLength={mode === "register" ? 8 : 1}
          maxLength={200}
          autoComplete={mode === "register" ? "new-password" : "current-password"}
          value={f.password}
          onChange={set("password")}
        />
        {mode === "register" && <span className="mt-1 block text-xs text-muted">{t("passwordHint")}</span>}
      </label>
      {mode === "login" && (
        <p className="-mt-2 text-right text-sm">
          <Link href="/account/forgot" className="text-muted underline underline-offset-2 hover:text-ink">
            {t("forgot")}
          </Link>
        </p>
      )}
      {error && (
        <div role="alert" className="rounded-xl bg-blush-100 px-4 py-3 text-sm text-rose-700">
          {error.map((m) => (
            <p key={m}>{m}</p>
          ))}
        </div>
      )}
      <button type="submit" disabled={busy} className="w-full rounded-full bg-ink py-3.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60">
        {busy ? t("working") : mode === "login" ? t("loginButton") : t("registerButton")}
      </button>
      <p className="text-center text-sm text-muted">
        {mode === "login" ? t("noAccount") : t("haveAccount")}{" "}
        <Link href={`/account/${mode === "login" ? "register" : "login"}${query}`} className="text-ink underline underline-offset-2">
          {mode === "login" ? t("createOne") : t("loginTitle")}
        </Link>
      </p>
    </form>
  );
}

export function LogoutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/v1/auth/logout", { method: "POST" }).catch(() => null);
        router.replace("/");
        router.refresh();
      }}
      className="rounded-full border border-line px-4 py-2 text-sm hover:border-ink"
    >
      {label}
    </button>
  );
}
