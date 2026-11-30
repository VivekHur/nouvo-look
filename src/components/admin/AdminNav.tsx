"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/orders", label: "Orders", badge: "orders" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/batches", label: "Batches" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/settings", label: "Settings" },
];

export function AdminNav({ newOrders = 0 }: { newOrders?: number }) {
  const path = usePathname();
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto" aria-label="Admin">
      {LINKS.map((l) => {
        const active = l.exact ? path === l.href : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm sm:px-3 ${
              active ? "border-rose-600 font-medium text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {l.label}
            {l.badge === "orders" && newOrders > 0 && (
              <span className="ml-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white" aria-label={`${newOrders} new`}>
                {newOrders}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
