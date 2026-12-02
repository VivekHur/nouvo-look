"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/orders", label: "Orders", badge: "orders" },
  { href: "/admin/sales", label: "Sales" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/batches", label: "Batches" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/themes", label: "Themes" },
  { href: "/admin/settings", label: "Settings" },
];

type Counts = { newOrders: number; unreadChats: number };

export function AdminNav({ initial }: { initial: Counts }) {
  const path = usePathname();
  const [counts, setCounts] = useState(initial);
  useEffect(() => setCounts(initial), [initial]);
  // Refresh the badge every 20 s (new orders, unread chat messages).
  useEffect(() => {
    const tick = () =>
      document.visibilityState === "visible" &&
      fetch("/api/v1/admin/notifications")
        .then((r) => (r.ok ? r.json() : null))
        .then((c) => c && setCounts(c))
        .catch(() => {});
    const timer = setInterval(tick, 20_000);
    return () => clearInterval(timer);
  }, []);
  const badge = counts.newOrders + counts.unreadChats;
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
            {l.badge === "orders" && badge > 0 && (
              <span
                className="ml-1.5 rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-semibold text-white"
                title={`${counts.newOrders} new order(s), ${counts.unreadChats} order(s) with unread messages`}
                aria-label={`${counts.newOrders} new orders, ${counts.unreadChats} with unread messages`}
              >
                {badge}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
