import { requireAdmin } from "@/server/http/auth";
import { handler, json, parseJson } from "@/server/http/handler";
import { ThemeModeInput } from "@/server/schemas/admin";
import { setThemeMode, themesOverview } from "@/server/services/themes";

export const GET = handler(async (req) => {
  await requireAdmin(req);
  return json(await themesOverview());
});

export const PATCH = handler(async (req) => {
  await requireAdmin(req);
  return json(await setThemeMode((await parseJson(req, ThemeModeInput)).mode));
});
