import { requireAdmin } from "@/server/http/auth";
import { ApiError } from "@/server/http/errors";
import { handler, json, parseJson } from "@/server/http/handler";
import { ThemeInput } from "@/server/schemas/admin";
import { updateTheme } from "@/server/services/themes";
import { THEME_KEYS, type ThemeKey } from "@/lib/themes";

type P = { key: string };

export const PUT = handler<P>(async (req, { params }) => {
  await requireAdmin(req);
  const key = (await params).key.toUpperCase();
  if (!(THEME_KEYS as readonly string[]).includes(key)) throw new ApiError(404, "NOT_FOUND", "Theme not found");
  return json(await updateTheme(key as ThemeKey, await parseJson(req, ThemeInput)));
});
