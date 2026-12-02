"use client";

import { createContext, useContext } from "react";
import type { ThemeLook } from "@/lib/themes";

type Slug = ThemeLook["slug"] | null;

const Ctx = createContext<Slug>(null);

/** The festive theme showing on the customer site (null = none). */
export function ThemeSlugProvider({ slug, children }: { slug: Slug; children: React.ReactNode }) {
  return <Ctx.Provider value={slug}>{children}</Ctx.Provider>;
}

export const useThemeSlug = () => useContext(Ctx);
