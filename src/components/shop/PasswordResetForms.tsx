"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Link } from "@/i18n/navigation";

const input =
  "block w-full rounded-xl border border-line bg-white px-4 py-3 text-base outline-none focus:border-ink focus:ring-2 focus:ring-blush-200";
const button = "w-full rounded-full bg-ink py-3.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60";

export function ForgotPasswordForm() {
  const t = useTranslations("account");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (state === "sent") {
    return (
      <div className="space-y-4 text-center">
        <p role="status" className="rounded-xl bg-blush-50 px-4 py-4 text-sm">{t("forgotSent")}</p>
        <Link href="/account/login" className="text-sm underline underline-offset-2">{t("backToLogin")}</Link>
      </div>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        setError(null);
        const res = await fetch("/api/v1/auth/password/forgot", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, locale }) }).catch(() => null);
        if (res && res.ok) setState("sent");
        else {
          const data = await res?.json().catch(() => null);
          setError(data?.error?.message ?? t("error"));
          setState("error");
        }
      }}
    >
      <label className="block">
        <span className="text-sm font-medium">{t("email")}</span>
        <input className={`${input} mt-1`} type="email" required autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      {error && <p role="alert" className="rounded-xl bg-blush-100 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <button type="submit" disabled={state === "busy"} className={button}>{state === "busy" ? t("working") : t("forgotButton")}</button>
      <p className="text-center text-sm"><Link href="/account/login" className="text-muted underline underline-offset-2 hover:text-ink">{t("backToLogin")}</Link></p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("account");
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done" | "invalid">(token ? "idle" : "invalid");
  const [error, setError] = useState<string | null>(null);

  if (state === "done") {
    return (
      <div className="space-y-4 text-center">
        <p role="status" className="rounded-xl bg-blush-50 px-4 py-4 text-sm">{t("resetDone")}</p>
        <Link href="/account/login" className="inline-block rounded-full bg-ink px-6 py-3 text-sm font-medium text-white hover:bg-rose-700">{t("loginButton")}</Link>
      </div>
    );
  }
  if (state === "invalid") {
    return (
      <div className="space-y-4 text-center">
        <p role="alert" className="rounded-xl bg-blush-100 px-4 py-4 text-sm text-rose-700">{t("resetInvalid")}</p>
        <Link href="/account/forgot" className="text-sm underline underline-offset-2">{t("askNewLink")}</Link>
      </div>
    );
  }
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setState("busy");
        setError(null);
        const res = await fetch("/api/v1/auth/password/reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, password }) }).catch(() => null);
        if (res?.ok) return setState("done");
        if (res?.status === 400) return setState("invalid");
        const data = await res?.json().catch(() => null);
        const details = Array.isArray(data?.error?.details) ? data.error.details.map((d: { message: string }) => d.message).join(" ") : null;
        setError(details || data?.error?.message || t("error"));
        setState("idle");
      }}
    >
      <label className="block">
        <span className="text-sm font-medium">{t("newPassword")}</span>
        <input className={`${input} mt-1`} type="password" required minLength={8} maxLength={200} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <span className="mt-1 block text-xs text-muted">{t("passwordHint")}</span>
      </label>
      {error && <p role="alert" className="rounded-xl bg-blush-100 px-4 py-3 text-sm text-rose-700">{error}</p>}
      <button type="submit" disabled={state === "busy"} className={button}>{state === "busy" ? t("working") : t("resetButton")}</button>
    </form>
  );
}
