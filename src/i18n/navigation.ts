import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/** Locale-aware Link / router helpers for customer pages. */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
