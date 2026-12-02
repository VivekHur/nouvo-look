/**
 * Ready-made festive themes. The look (colours, decorations, Mimi's costume)
 * is designed here; the admin only writes the banner and picks the dates.
 * Colours are applied as CSS variables in globals.css ([data-theme=...]).
 * White text on `accent` and `accentDark` is at least 5:1.
 */
export const THEME_KEYS = ["CHRISTMAS", "VALENTINE", "DIWALI", "CNY"] as const;
export type ThemeKey = (typeof THEME_KEYS)[number];

export const THEME_MODES = ["AUTO", "OFF", ...THEME_KEYS] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export type ThemeLook = {
  name: string;
  /** Short note for the admin. */
  description: string;
  emoji: string;
  /** Lowercase id used for data-theme and CSS. */
  slug: "christmas" | "valentine" | "diwali" | "cny";
  swatches: string[];
};

export const THEMES: Record<ThemeKey, ThemeLook> = {
  CHRISTMAS: {
    name: "Christmas",
    description: "Red and green, falling snow, twinkling lights under the header, Mimi in a Santa hat.",
    emoji: "🎄",
    slug: "christmas",
    swatches: ["#b3261e", "#1f5c3f", "#f4ebe3"],
  },
  VALENTINE: {
    name: "Valentine's Day",
    description: "Pinks and reds, floating hearts, a heart garland under the header, Mimi with a heart clip.",
    emoji: "💕",
    slug: "valentine",
    swatches: ["#c2185b", "#e05589", "#fde7ee"],
  },
  DIWALI: {
    name: "Diwali",
    description: "Warm gold and orange, twinkling sparkles, little glowing lamps under the header, Mimi with a marigold.",
    emoji: "🪔",
    slug: "diwali",
    swatches: ["#b45309", "#d97706", "#fdf0d9"],
  },
  CNY: {
    name: "Chinese New Year",
    description: "Red and gold, swaying lanterns and gold sparkles, Mimi with a red bow.",
    emoji: "🏮",
    slug: "cny",
    swatches: ["#c62828", "#b8860b", "#fdecd8"],
  },
};

/** Default banner texts (the admin can change them). */
export const DEFAULT_BANNERS: Record<ThemeKey, { en: string; fr: string }> = {
  CHRISTMAS: { en: "Merry Christmas! Festive finds, every one of a kind ✨", fr: "Joyeux Noël ! Des trouvailles festives, toutes uniques ✨" },
  VALENTINE: { en: "Love at first sight 💕 Find something special", fr: "Coup de cœur 💕 Trouvez la pièce spéciale" },
  DIWALI: { en: "Happy Diwali ✨ Shine bright in something new-to-you", fr: "Joyeux Diwali ✨ Brillez avec une nouvelle trouvaille" },
  CNY: { en: "Happy Lunar New Year 🧧 Fresh finds for a fresh start", fr: "Bonne année lunaire 🧧 Des trouvailles pour bien commencer" },
};

/** What the customer site needs to show the active theme. */
export type ActiveTheme = { key: ThemeKey; slug: ThemeLook["slug"]; banner: { text: string; url: string | null } | null };
