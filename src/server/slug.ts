import { randomBytes } from "node:crypto";

export function slugify(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Slug with a short random suffix so one-of-a-kind items never collide. */
export function uniqueSlug(text: string): string {
  const base = slugify(text) || "item";
  return `${base}-${randomBytes(3).toString("hex")}`;
}
