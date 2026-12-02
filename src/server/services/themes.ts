import type { z } from "zod";
import { prisma } from "@/server/db";
import type { Theme } from "@/generated/prisma/client";
import { endOfDayMuExclusive, startOfDayMu, toMuDay, toMuEndDay } from "@/lib/dates";
import { DEFAULT_BANNERS, THEME_KEYS, THEME_MODES, THEMES, type ActiveTheme, type ThemeKey, type ThemeMode } from "@/lib/themes";
import type { ThemeInput } from "@/server/schemas/admin";
import { getSettings } from "./settings";

/**
 * Festive themes. Each ready-made theme has a banner and optional dates.
 * The setting `themeMode` decides what shows: AUTO (the theme whose dates
 * include today; if several, the one that started last), OFF, or a forced theme.
 */

/** Built-in dates for new rows: Christmas 1–26 Dec, Valentine's 7–14 Feb (the next ones). */
function defaultDates(key: ThemeKey, now: Date): { startsAt: Date; endsAt: Date } | null {
  const today = toMuDay(now);
  const year = Number(today.slice(0, 4));
  const span = (from: string, to: string) => {
    const y = today > `${year}-${to}` ? year + 1 : year;
    return { startsAt: startOfDayMu(`${y}-${from}`), endsAt: endOfDayMuExclusive(`${y}-${to}`) };
  };
  if (key === "CHRISTMAS") return span("12-01", "12-26");
  if (key === "VALENTINE") return span("02-07", "02-14");
  return null;
}

/** All themes in a fixed order, creating any that don't exist yet with their defaults. */
export async function listThemes(now = new Date()): Promise<Theme[]> {
  let rows = await prisma.theme.findMany();
  const missing = THEME_KEYS.filter((k) => !rows.some((r) => r.key === k));
  if (missing.length) {
    await prisma.theme.createMany({
      data: missing.map((key) => ({ key, bannerEn: DEFAULT_BANNERS[key].en, bannerFr: DEFAULT_BANNERS[key].fr, ...defaultDates(key, now) })),
      skipDuplicates: true,
    });
    rows = await prisma.theme.findMany();
  }
  return THEME_KEYS.map((k) => rows.find((r) => r.key === k)!).filter(Boolean);
}

const inDates = (t: Theme, now: Date) => !!t.startsAt && !!t.endsAt && t.startsAt <= now && now < t.endsAt;

function pickActive(mode: ThemeMode, rows: Theme[], now: Date): Theme | null {
  if (mode === "OFF") return null;
  if (mode !== "AUTO") return rows.find((r) => r.key === mode) ?? null;
  return rows.filter((r) => inDates(r, now)).sort((a, b) => b.startsAt!.getTime() - a.startsAt!.getTime())[0] ?? null;
}

const toMode = (v: string): ThemeMode => ((THEME_MODES as readonly string[]).includes(v) ? (v as ThemeMode) : "AUTO");

/** The theme the customer site shows right now, with its banner in the visitor's language. */
export async function activeTheme(locale: "en" | "fr", now = new Date()): Promise<ActiveTheme | null> {
  const [settings, rows] = await Promise.all([getSettings(), listThemes(now)]);
  const t = pickActive(toMode(settings.themeMode), rows, now);
  if (!t) return null;
  const text = (locale === "fr" && t.bannerFr.trim()) || t.bannerEn.trim();
  return { key: t.key, slug: THEMES[t.key].slug, banner: text ? { text, url: t.bannerUrl } : null };
}

export function themeDto(t: Theme, now = new Date()) {
  return {
    key: t.key,
    name: THEMES[t.key].name,
    bannerEn: t.bannerEn,
    bannerFr: t.bannerFr,
    bannerUrl: t.bannerUrl,
    startDay: t.startsAt ? toMuDay(t.startsAt) : null,
    endDay: t.endsAt ? toMuEndDay(t.endsAt) : null,
    inDates: inDates(t, now),
  };
}

/** Admin overview: mode, the theme showing now, and every theme. */
export async function themesOverview(now = new Date()) {
  const [settings, rows] = await Promise.all([getSettings(), listThemes(now)]);
  const mode = toMode(settings.themeMode);
  return { mode, showingNow: pickActive(mode, rows, now)?.key ?? null, themes: rows.map((r) => themeDto(r, now)) };
}

export async function setThemeMode(mode: ThemeMode) {
  await getSettings();
  await prisma.setting.update({ where: { id: 1 }, data: { themeMode: mode } });
  return themesOverview();
}

export async function updateTheme(key: ThemeKey, input: z.infer<typeof ThemeInput>) {
  await listThemes();
  const row = await prisma.theme.update({
    where: { key },
    data: {
      bannerEn: input.bannerEn,
      bannerFr: input.bannerFr,
      bannerUrl: input.bannerUrl,
      startsAt: input.startDay ? startOfDayMu(input.startDay) : null,
      endsAt: input.endDay ? endOfDayMuExclusive(input.endDay) : null,
    },
  });
  return themeDto(row);
}
