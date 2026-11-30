import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

/* Small set of admin UI building blocks (Tailwind). */

const btnBase =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";
export const btn = {
  primary: `${btnBase} bg-ink text-white hover:bg-rose-700`,
  secondary: `${btnBase} border border-line bg-white text-ink hover:bg-blush-50`,
  danger: `${btnBase} border border-red-200 bg-white text-red-700 hover:bg-red-50`,
  ghost: `${btnBase} text-muted hover:bg-blush-50 hover:text-ink`,
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof btn }) {
  return <button type="button" className={`${btn[variant]} ${className}`} {...props} />;
}

export function LinkButton({
  variant = "primary",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
  return <Link className={`${btn[variant]} ${className}`} {...props} />;
}

export const inputCls =
  "block w-full rounded-lg border border-line bg-white px-3 py-2 text-base outline-none focus:border-rose-600 focus:ring-2 focus:ring-blush-200 sm:text-sm disabled:bg-blush-50";

export function Field({
  label,
  hint,
  required,
  children,
  className = "",
}: {
  label: string;
  hint?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="text-sm font-medium">
        {label}
        {required && <span className="text-rose-600"> *</span>}
      </span>
      <div className="mt-1">{children}</div>
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Card({ title, actions, children, className = "" }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-4 sm:p-6 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl font-medium">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function ErrorBox({ message, problems }: { message?: string | null; problems?: string[] }) {
  if (!message && !problems?.length) return null;
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
      {message && <p>{message}</p>}
      {!!problems?.length && (
        <ul className="mt-1 list-inside list-disc">
          {problems.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-blush-200 bg-blush-50 px-3 py-2 text-sm">{children}</div>;
}

const STATUS_STYLE: Record<string, string> = {
  DRAFT: "bg-gray-100 text-gray-700",
  AVAILABLE: "bg-emerald-50 text-emerald-700",
  RESERVED: "bg-amber-50 text-amber-800",
  SOLD: "bg-blush-100 text-rose-700",
  HIDDEN: "bg-slate-100 text-slate-600",
};
export const STATUS_LABEL: Record<string, string> = {
  DRAFT: "Draft",
  AVAILABLE: "On sale",
  RESERVED: "Reserved",
  SOLD: "Sold",
  HIDDEN: "Hidden",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? ""}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export const CONDITION_LABEL: Record<string, string> = {
  NEW_WITH_TAGS: "New with tags",
  LIKE_NEW: "Like new",
  GOOD: "Good",
  FAIR: "Fair",
};

export function PriceTag({ pricing }: { pricing: { originalPrice: number; finalPrice: number; onSale: boolean } }) {
  const fmt = (n: number) => `Rs ${n.toLocaleString("en-US")}`;
  if (!pricing.onSale) return <span className="font-medium">{fmt(pricing.originalPrice)}</span>;
  return (
    <span>
      <span className="font-medium text-rose-700">{fmt(pricing.finalPrice)}</span>{" "}
      <s className="text-xs text-muted">{fmt(pricing.originalPrice)}</s>
    </span>
  );
}
